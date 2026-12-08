import { distinctUntilChanged, map, Observable } from 'rxjs';
import { AuthBackend } from '../../app/core/data/auth-backend';
import { AppError } from '../../app/core/data/app-error';
import { AppUser, RegisterUserData } from '../../app/core/models';
import { newId } from '../../app/core/util/id';
import { blobToDataUrl } from '../../app/core/util/image-compress';
import { hashPassword, InMemoryStore } from './in-memory-store';

export class InMemoryAuthBackend extends AuthBackend {
  readonly user$: Observable<AppUser | null>;

  constructor(private readonly store: InMemoryStore) {
    super();
    this.user$ = store.state$.pipe(
      map((s) => s.accounts.find((a) => a.user.uid === s.sessionUid)?.user ?? null),
      distinctUntilChanged()
    );
  }

  async signIn(identifier: string, password: string): Promise<AppUser> {
    const id = identifier.trim().toLowerCase();
    const hash = await hashPassword(password);
    const account = this.store.value.accounts.find(
      (a) => a.user.email.toLowerCase() === id || a.user.studentNumber?.toLowerCase() === id
    );
    if (!account || account.passwordHash !== hash) {
      throw new AppError('invalid-credentials', 'Invalid Student ID / email or password.');
    }
    this.store.update((s) => ({ ...s, sessionUid: account.user.uid }));
    return account.user;
  }

  async register(data: RegisterUserData): Promise<AppUser> {
    const email = data.email.trim().toLowerCase();
    const studentNumber = data.studentNumber.trim();
    const accounts = this.store.value.accounts;
    if (accounts.some((a) => a.user.email.toLowerCase() === email)) {
      throw new AppError('email-in-use', 'An account with this email already exists.');
    }
    if (accounts.some((a) => a.user.studentNumber?.toLowerCase() === studentNumber.toLowerCase())) {
      throw new AppError('student-number-in-use', `Student Number ${studentNumber} is already registered.`);
    }
    const user: AppUser = {
      uid: newId('u'),
      firstName: data.firstName.trim(),
      lastName: data.lastName.trim(),
      studentNumber,
      email,
      role: 'student', // self-registration can never create admins
      createdAt: new Date().toISOString()
    };
    const passwordHash = await hashPassword(data.password);
    this.store.update((s) => ({ ...s, accounts: [...s.accounts, { user, passwordHash }] }));
    return user;
  }

  async signOut(): Promise<void> {
    this.store.update((s) => ({ ...s, sessionUid: null }));
  }

  async sendPasswordReset(identifier: string): Promise<void> {
    if (!identifier.trim()) throw new AppError('invalid-argument', 'Enter your email or Student ID.');
    // Intentionally does not reveal whether the account exists.
  }

  async updateAvatar(image: Blob | null): Promise<AppUser> {
    const uid = this.store.value.sessionUid;
    if (!uid) throw new AppError('permission-denied', 'You are signed out.');
    const avatarUrl = image ? await blobToDataUrl(image) : undefined;
    let updated: AppUser | undefined;
    this.store.update((s) => ({
      ...s,
      accounts: s.accounts.map((a) => {
        if (a.user.uid !== uid) return a;
        updated = { ...a.user, avatarUrl };
        return { ...a, user: updated };
      }),
      registrations: s.registrations.map((r) => (r.uid === uid ? { ...r, avatarUrl } : r))
    }));
    return updated!;
  }

  /** Test/demo helper: create an account with an explicit role. */
  async createAccount(user: Omit<AppUser, 'uid' | 'createdAt'> & { uid?: string }, password: string): Promise<AppUser> {
    const full: AppUser = { uid: user.uid ?? newId('u'), createdAt: new Date().toISOString(), ...user };
    const passwordHash = await hashPassword(password);
    this.store.update((s) => ({ ...s, accounts: [...s.accounts, { user: full, passwordHash }] }));
    return full;
  }
}
