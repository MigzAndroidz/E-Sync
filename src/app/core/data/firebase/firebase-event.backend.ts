import { inject, Injectable, NgZone } from '@angular/core';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  DocumentData,
  onSnapshot,
  orderBy,
  Query,
  query,
  QueryDocumentSnapshot,
  Timestamp,
  updateDoc,
  where
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { Observable, shareReplay } from 'rxjs';
import { BadgeToken, CheckInResult, EventBackend } from '../event-backend';
import { EsyncEvent, EventInput, Registration, RegistrationStatus } from '../../models';
import { sanitizeEvent } from '../../domain/events';
import { FIREBASE } from './firebase-app';
import { guard, mapFirebaseError } from './firebase-errors';

@Injectable()
export class FirebaseEventBackend extends EventBackend {
  private readonly fb = inject(FIREBASE);
  private readonly zone = inject(NgZone);

  readonly events$: Observable<EsyncEvent[]> = this.watch(
    query(collection(this.fb.db, 'events'), orderBy('date')),
    (d) => ({ id: d.id, ...(d.data() as Omit<EsyncEvent, 'id'>) })
  ).pipe(shareReplay({ bufferSize: 1, refCount: true }));

  myRegistrations$(uid: string): Observable<Registration[]> {
    return this.watch(query(collection(this.fb.db, 'registrations'), where('uid', '==', uid)), toRegistration);
  }

  allRegistrations$(): Observable<Registration[]> {
    return this.watch(collection(this.fb.db, 'registrations'), toRegistration);
  }

  registerForEvent(eventId: string): Promise<Registration> {
    return this.call<Registration>('registerForEvent', { eventId });
  }

  async cancelRegistration(eventId: string): Promise<void> {
    await this.call('cancelRegistration', { eventId });
  }

  issueBadgeToken(registrationId: string): Promise<BadgeToken> {
    return this.call<BadgeToken>('issueBadge', { registrationId });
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
    return guard(() => deleteDoc(doc(this.fb.db, 'events', eventId)));
  }

  adminAddRegistration(input: { studentNumber: string; eventId: string }): Promise<Registration> {
    return this.call<Registration>('adminAddRegistration', input);
  }

  async adminRemoveRegistration(registrationId: string): Promise<void> {
    await this.call('adminRemoveRegistration', { registrationId });
  }

  async adminSetStatus(registrationId: string, status: RegistrationStatus): Promise<void> {
    await this.call('adminSetStatus', { registrationId, status });
  }

  checkInWithToken(token: string, eventId: string, scannedAt?: number): Promise<CheckInResult> {
    return this.call<CheckInResult>('checkIn', { token, eventId, scannedAt });
  }

  private call<T>(name: string, data: unknown): Promise<T> {
    return guard(async () => {
      const res = await httpsCallable<unknown, T>(this.fb.functions, name)(data);
      return normalizeNulls(res.data) as T;
    });
  }

  private watch<T>(q: Query<DocumentData>, map: (d: QueryDocumentSnapshot) => T): Observable<T[]> {
    return new Observable<T[]>((subscriber) =>
      onSnapshot(
        q,
        { includeMetadataChanges: false },
        (snap) => this.zone.run(() => subscriber.next(snap.docs.map(map))),
        (err) => this.zone.run(() => subscriber.error(mapFirebaseError(err)))
      )
    );
  }
}

function toIso(v: unknown): string | undefined {
  if (v instanceof Timestamp) return v.toDate().toISOString();
  if (typeof v === 'string') return v;
  return undefined;
}

function toRegistration(d: QueryDocumentSnapshot): Registration {
  const x = d.data();
  return {
    id: d.id,
    uid: x['uid'],
    eventId: x['eventId'],
    studentName: x['studentName'] ?? '',
    studentNumber: x['studentNumber'] ?? undefined,
    avatarUrl: x['avatarUrl'] ?? undefined,
    status: x['status'],
    // serverTimestamp is null until the server confirms; fall back to now for display.
    registeredAt: toIso(x['registeredAt']) ?? new Date().toISOString(),
    checkedInAt: toIso(x['checkedInAt'])
  };
}

/** Callable responses use null for missing optional fields; the app model uses undefined. */
function normalizeNulls<T>(value: T): T {
  if (Array.isArray(value)) return value.map(normalizeNulls) as T;
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, v === null ? undefined : normalizeNulls(v)])
    ) as T;
  }
  return value;
}
