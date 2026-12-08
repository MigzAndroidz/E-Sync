import { inject, Injectable, NgZone } from '@angular/core';
import {
  createUserWithEmailAndPassword,
  onIdTokenChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  User
} from 'firebase/auth';
import { deleteField, doc, getDoc, onSnapshot, updateDoc, writeBatch } from 'firebase/firestore';
import { Observable, shareReplay } from 'rxjs';
import { AuthBackend } from '../auth-backend';
import { AppError } from '../app-error';
import { AppUser, RegisterUserData, UserRole } from '../../models';
import { FIREBASE } from './firebase-app';
import { guard, mapFirebaseError } from './firebase-errors';
import { hasAdminDoc } from './spark/spark-ops';
import { blobToDataUrl, MAX_INLINE_AVATAR_BYTES } from '../../util/image-compress';

interface UserDoc {
  firstName: string;
  lastName: string;
  studentNumber?: string | null;
  email: string;
  role?: UserRole;
  avatarUrl?: string | null;
  createdAt: string;
}

@Injectable()
export class FirebaseAuthBackend extends AuthBackend {
  private readonly fb = inject(FIREBASE);
  private readonly zone = inject(NgZone);

  /** Auth state + role claim + live profile document. */
  readonly user$: Observable<AppUser | null | undefined> = new Observable<AppUser | null | undefined>(
    (subscriber) => {
      subscriber.next(undefined);
      let unsubProfile: (() => void) | null = null;
      const unsubAuth = onIdTokenChanged(this.fb.auth, async (fbUser) => {
        unsubProfile?.();
        unsubProfile = null;
        if (!fbUser) {
          this.zone.run(() => subscriber.next(null));
          return;
        }
        const role = await this.roleFor(fbUser);
        unsubProfile = onSnapshot(
          doc(this.fb.db, 'users', fbUser.uid),
          (snap) => {
            const data = snap.data() as UserDoc | undefined;
            this.zone.run(() => subscriber.next(toAppUser(fbUser, role, data)));
          },
          (err) => this.zone.run(() => subscriber.error(mapFirebaseError(err)))
        );
      });
      return () => {
        unsubProfile?.();
        unsubAuth();
      };
    }
  ).pipe(shareReplay({ bufferSize: 1, refCount: false }));

  async signIn(identifier: string, password: string): Promise<AppUser> {
    return guard(async () => {
      const email = identifier.includes('@') ? identifier.toLowerCase() : await this.emailForStudentNumber(identifier);
      const cred = await signInWithEmailAndPassword(this.fb.auth, email, password);
      return this.loadUser(cred.user);
    });
  }

  async register(data: RegisterUserData): Promise<AppUser> {
    return guard(async () => {
      const email = data.email.trim().toLowerCase();
      const studentNumber = data.studentNumber.trim();
      const taken = await getDoc(doc(this.fb.db, 'studentNumbers', studentNumber));
      if (taken.exists()) {
        throw new AppError('student-number-in-use', `Student Number ${studentNumber} is already registered.`);
      }
      const cred = await createUserWithEmailAndPassword(this.fb.auth, email, data.password);
      try {
        const profile: UserDoc = {
          firstName: data.firstName.trim(),
          lastName: data.lastName.trim(),
          studentNumber,
          email,
          role: 'student', // enforced by firestore.rules; admin = custom claim (Blaze) or admins/{uid} doc (Spark)
          createdAt: new Date().toISOString()
        };
        const batch = writeBatch(this.fb.db);
        batch.set(doc(this.fb.db, 'studentNumbers', studentNumber), { uid: cred.user.uid, email });
        batch.set(doc(this.fb.db, 'users', cred.user.uid), profile);
        await batch.commit();
        return toAppUser(cred.user, 'student', profile);
      } catch (err) {
        // Roll back the orphaned auth account (e.g. student number claimed concurrently).
        await cred.user.delete().catch(() => undefined);
        if (err instanceof Error && 'code' in err && err.code === 'permission-denied') {
          throw new AppError('student-number-in-use', `Student Number ${studentNumber} is already registered.`, err);
        }
        throw err;
      }
    });
  }

  signOut(): Promise<void> {
    return guard(() => signOut(this.fb.auth));
  }

  async sendPasswordReset(identifier: string): Promise<void> {
    return guard(async () => {
      try {
        const email = identifier.includes('@') ? identifier.toLowerCase() : await this.emailForStudentNumber(identifier);
        await sendPasswordResetEmail(this.fb.auth, email);
      } catch (err) {
        // Don't reveal whether an account exists.
        if (err instanceof AppError && err.code === 'invalid-credentials') return;
        if (err instanceof Error && 'code' in err && err.code === 'auth/user-not-found') return;
        throw err;
      }
    });
  }

  async updateAvatar(image: Blob | null): Promise<AppUser> {
    return guard(async () => {
      const user = this.fb.auth.currentUser;
      if (!user) throw new AppError('permission-denied', 'Please sign in again.');
      if (this.fb.mode === 'spark') {
        // No Cloud Storage on Spark: store the (already ≤ 60 KB) JPEG as a data URL on the profile.
        if (image && image.size > MAX_INLINE_AVATAR_BYTES) {
          throw new AppError('invalid-argument', 'Photo is too large. Please choose a smaller image.');
        }
        const userRef = doc(this.fb.db, 'users', user.uid);
        await updateDoc(userRef, { avatarUrl: image ? await blobToDataUrl(image) : deleteField() });
        return this.loadUser(user);
      }
      const { deleteObject, getDownloadURL, ref, uploadBytes } = await import('firebase/storage');
      const objectRef = ref(await this.fb.storage(), `avatars/${user.uid}/avatar.jpg`);
      const userRef = doc(this.fb.db, 'users', user.uid);
      if (image) {
        await uploadBytes(objectRef, image, { contentType: 'image/jpeg', cacheControl: 'public, max-age=86400' });
        const url = await getDownloadURL(objectRef);
        await updateDoc(userRef, { avatarUrl: url });
      } else {
        await deleteObject(objectRef).catch((err: { code?: string }) => {
          if (err?.code !== 'storage/object-not-found') throw err;
        });
        await updateDoc(userRef, { avatarUrl: deleteField() });
      }
      return this.loadUser(user);
    });
  }

  private async emailForStudentNumber(studentNumber: string): Promise<string> {
    const snap = await getDoc(doc(this.fb.db, 'studentNumbers', studentNumber.trim()));
    const email = snap.data()?.['email'] as string | undefined;
    if (!email) throw new AppError('invalid-credentials', 'Invalid Student ID / email or password.');
    return email;
  }

  private async loadUser(fbUser: User): Promise<AppUser> {
    const [role, snap] = await Promise.all([this.roleFor(fbUser), getDoc(doc(this.fb.db, 'users', fbUser.uid))]);
    return toAppUser(fbUser, role, snap.data() as UserDoc | undefined);
  }

  private async roleFor(fbUser: User): Promise<UserRole> {
    const token = await fbUser.getIdTokenResult();
    if (token.claims['admin'] === true) return 'admin';
    // Spark plan: admins are marked by an `admins/{uid}` doc (created in the console/Admin SDK only).
    return (await hasAdminDoc(this.fb.db, fbUser.uid)) ? 'admin' : 'student';
  }
}

function toAppUser(fbUser: User, role: UserRole, data: UserDoc | undefined): AppUser {
  return {
    uid: fbUser.uid,
    email: data?.email ?? fbUser.email ?? '',
    firstName: data?.firstName ?? fbUser.displayName ?? 'User',
    lastName: data?.lastName ?? '',
    studentNumber: data?.studentNumber ?? undefined,
    avatarUrl: data?.avatarUrl ?? undefined,
    createdAt: data?.createdAt ?? fbUser.metadata.creationTime ?? new Date().toISOString(),
    role // authoritative: custom claim or admins/{uid} doc, never the profile doc
  };
}
