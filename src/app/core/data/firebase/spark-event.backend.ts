import { inject, Injectable, NgZone } from '@angular/core';
import {
  addDoc,
  collection,
  doc,
  DocumentData,
  onSnapshot,
  orderBy,
  Query,
  query,
  QueryDocumentSnapshot,
  updateDoc,
  where
} from 'firebase/firestore';
import { Observable, shareReplay } from 'rxjs';
import { BadgeToken, CheckInResult, EventBackend } from '../event-backend';
import { AppError } from '../app-error';
import { EsyncEvent, EventInput, Registration, RegistrationStatus, registrationId } from '../../models';
import { sanitizeEvent } from '../../domain/events';
import { FIREBASE } from './firebase-app';
import { guard, mapFirebaseError } from './firebase-errors';
import * as ops from './spark/spark-ops';

/**
 * Spark-plan backend: no Cloud Functions. Every operation is a client-side Firestore
 * transaction whose invariants (self-only registration, capacity counter, admin-only
 * check-in, badge ownership) are enforced by firestore.rules.
 */
@Injectable()
export class SparkEventBackend extends EventBackend {
  private readonly fb = inject(FIREBASE);
  private readonly zone = inject(NgZone);
  override readonly supportsBadgeRevocation = true;

  readonly events$: Observable<EsyncEvent[]> = this.watch(
    query(collection(this.fb.db, 'events'), orderBy('date')),
    (d) => {
      const { lastRegChange: _ignored, ...data } = d.data() as Omit<EsyncEvent, 'id'> & { lastRegChange?: string };
      return { id: d.id, ...data };
    }
  ).pipe(shareReplay({ bufferSize: 1, refCount: true }));

  myRegistrations$(uid: string): Observable<Registration[]> {
    return this.watch(query(collection(this.fb.db, 'registrations'), where('uid', '==', uid)), toRegistration);
  }

  allRegistrations$(): Observable<Registration[]> {
    return this.watch(collection(this.fb.db, 'registrations'), toRegistration);
  }

  registerForEvent(eventId: string): Promise<Registration> {
    return guard(async () =>
      ops.registerStudent(this.fb.db, await ops.loadStudent(this.fb.db, this.uid()), eventId, 'Pending')
    );
  }

  cancelRegistration(eventId: string): Promise<void> {
    return guard(() => {
      const uid = this.uid();
      return ops.removeRegistration(this.fb.db, registrationId(eventId, uid), { asAdmin: false, callerUid: uid });
    });
  }

  issueBadgeToken(regId: string): Promise<BadgeToken> {
    return guard(async () => ({ token: await ops.readOwnBadge(this.fb.db, regId) }));
  }

  createEvent(input: EventInput): Promise<EsyncEvent> {
    return guard(async () => {
      const data = { ...sanitizeEvent(input), registeredCount: 0 };
      const created = await addDoc(collection(this.fb.db, 'events'), data);
      return { id: created.id, ...data };
    });
  }

  updateEvent(eventId: string, patch: Partial<EventInput>): Promise<void> {
    return guard(async () => {
      const clean = { ...patch } as Record<string, unknown>;
      if (patch.capacity !== undefined) clean['capacity'] = Math.max(1, Math.floor(Number(patch.capacity) || 1));
      for (const k of ['title', 'category', 'date', 'time', 'venue', 'description'] as const) {
        if (typeof patch[k] === 'string') clean[k] = patch[k]!.trim();
      }
      await updateDoc(doc(this.fb.db, 'events', eventId), clean);
    });
  }

  deleteEvent(eventId: string): Promise<void> {
    return guard(() => ops.deleteEventCascade(this.fb.db, eventId));
  }

  adminAddRegistration(input: { studentNumber: string; eventId: string }): Promise<Registration> {
    return guard(async () =>
      ops.registerStudent(
        this.fb.db,
        await ops.studentByNumber(this.fb.db, input.studentNumber.trim()),
        input.eventId,
        'Registered'
      )
    );
  }

  adminRemoveRegistration(regId: string): Promise<void> {
    return guard(() => ops.removeRegistration(this.fb.db, regId, { asAdmin: true, callerUid: this.uid() }));
  }

  adminSetStatus(regId: string, status: RegistrationStatus): Promise<void> {
    return guard(() => ops.setRegistrationStatus(this.fb.db, this.uid(), regId, status));
  }

  override revokeBadge(regId: string): Promise<void> {
    return guard(() => ops.revokeBadge(this.fb.db, regId));
  }

  override regenerateBadge(regId: string): Promise<void> {
    return guard(async () => {
      await ops.regenerateBadge(this.fb.db, regId);
    });
  }

  checkInWithToken(token: string, eventId: string, scannedAt?: number): Promise<CheckInResult> {
    return guard(async () => {
      const result = await ops.checkInWithBadge(this.fb.db, this.uid(), token.trim(), eventId, scannedAt);
      const avatarUrl = result.registration.avatarUrl ?? (await ops.loadAvatar(this.fb.db, result.registration.uid));
      return { ...result, registration: { ...result.registration, avatarUrl } };
    });
  }

  private uid(): string {
    const uid = this.fb.auth.currentUser?.uid;
    if (!uid) throw new AppError('permission-denied', 'Please sign in again.');
    return uid;
  }

  private watch<T>(q: Query<DocumentData>, map: (d: QueryDocumentSnapshot) => T): Observable<T[]> {
    return new Observable<T[]>((subscriber) =>
      onSnapshot(
        q,
        (snap) => this.zone.run(() => subscriber.next(snap.docs.map(map))),
        (err) => this.zone.run(() => subscriber.error(mapFirebaseError(err)))
      )
    );
  }
}

function toRegistration(d: QueryDocumentSnapshot): Registration {
  return ops.toRegistrationModel(d.id, d.data());
}
