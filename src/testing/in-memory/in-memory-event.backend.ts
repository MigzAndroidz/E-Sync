import { distinctUntilChanged, map, Observable } from 'rxjs';
import { BadgeToken, CheckInResult, EventBackend } from '../../app/core/data/event-backend';
import { AppError } from '../../app/core/data/app-error';
import {
  AppUser,
  EsyncEvent,
  EventInput,
  Registration,
  RegistrationStatus,
  registrationId
} from '../../app/core/models';
import { newId } from '../../app/core/util/id';
import { InMemoryStore } from './in-memory-store';
import { sanitizeEvent } from '../../app/core/domain/events';

const TOKEN_TTL_MS = 5 * 60 * 1000;

/**
 * In-memory implementation of the event backend (unit tests only).
 * Test double that mirrors the Cloud Functions rules; tokens are NOT signed.
 */
export class InMemoryEventBackend extends EventBackend {
  readonly events$: Observable<EsyncEvent[]>;

  constructor(
    private readonly store: InMemoryStore,
    private readonly now: () => number = () => Date.now()
  ) {
    super();
    this.events$ = store.state$.pipe(
      map((s) => s.events.map((e) => ({ ...e, registeredCount: count(s.registrations, e.id) }))),
      distinctUntilChanged()
    );
  }

  myRegistrations$(uid: string): Observable<Registration[]> {
    return this.store.state$.pipe(
      map((s) => s.registrations.filter((r) => r.uid === uid)),
      distinctUntilChanged()
    );
  }

  allRegistrations$(): Observable<Registration[]> {
    return this.store.state$.pipe(
      map((s) => {
        this.requireAdmin();
        return s.registrations;
      })
    );
  }

  async registerForEvent(eventId: string): Promise<Registration> {
    const user = this.requireUser();
    return this.addRegistration(user, eventId, 'Pending');
  }

  async cancelRegistration(eventId: string): Promise<void> {
    const user = this.requireUser();
    const id = registrationId(eventId, user.uid);
    const reg = this.store.value.registrations.find((r) => r.id === id);
    if (!reg) throw new AppError('not-found', 'Registration not found.');
    if (reg.status === 'Checked-in') {
      throw new AppError('locked', 'You are already checked in; this registration can no longer be cancelled.');
    }
    this.store.update((s) => ({ ...s, registrations: s.registrations.filter((r) => r.id !== id) }));
  }

  async issueBadgeToken(regId: string): Promise<BadgeToken> {
    const user = this.requireUser();
    const reg = this.store.value.registrations.find((r) => r.id === regId);
    if (!reg || reg.uid !== user.uid) throw new AppError('not-found', 'Registration not found.');
    if (reg.status === 'Pending') {
      throw new AppError(
        'permission-denied',
        'Your QR Participant Pass is locked until an admin confirms your registration.'
      );
    }
    const expiresAt = this.now() + TOKEN_TTL_MS;
    const payload = { r: reg.id, e: reg.eventId, u: reg.uid, x: expiresAt };
    return { token: `dev.${btoa(JSON.stringify(payload))}`, expiresAt };
  }

  async createEvent(input: EventInput): Promise<EsyncEvent> {
    this.requireAdmin();
    const event: EsyncEvent = { ...sanitizeEvent(input), id: newId('evt') };
    this.store.update((s) => ({ ...s, events: [...s.events, event] }));
    return event;
  }

  async updateEvent(eventId: string, patch: Partial<EventInput>): Promise<void> {
    this.requireAdmin();
    const existing = this.store.value.events.find((e) => e.id === eventId);
    if (!existing) throw new AppError('not-found', 'Event not found.');
    const next = { ...existing, ...sanitizeEvent({ ...existing, ...patch }) };
    const used = count(this.store.value.registrations, eventId);
    if (next.capacity < used) {
      throw new AppError('invalid-argument', `Capacity cannot be lower than the ${used} current registrations.`);
    }
    this.store.update((s) => ({ ...s, events: s.events.map((e) => (e.id === eventId ? next : e)) }));
  }

  async deleteEvent(eventId: string): Promise<void> {
    this.requireAdmin();
    this.store.update((s) => ({
      ...s,
      events: s.events.filter((e) => e.id !== eventId),
      registrations: s.registrations.filter((r) => r.eventId !== eventId)
    }));
  }

  async adminAddRegistration(input: { studentNumber: string; eventId: string }): Promise<Registration> {
    this.requireAdmin();
    const sn = input.studentNumber.trim().toLowerCase();
    const student = this.store.value.accounts.find((a) => a.user.studentNumber?.toLowerCase() === sn)?.user;
    if (!student) throw new AppError('not-found', `No student account with number ${input.studentNumber}.`);
    return this.addRegistration(student, input.eventId, 'Registered');
  }

  async adminRemoveRegistration(regId: string): Promise<void> {
    this.requireAdmin();
    this.store.update((s) => ({ ...s, registrations: s.registrations.filter((r) => r.id !== regId) }));
  }

  async adminSetStatus(regId: string, status: RegistrationStatus): Promise<void> {
    this.requireAdmin();
    this.patchRegistration(regId, (r) => ({
      ...r,
      status,
      checkedInAt: status === 'Checked-in' ? (r.checkedInAt ?? new Date(this.now()).toISOString()) : undefined
    }));
  }

  async checkInWithToken(token: string, eventId: string, scannedAt?: number): Promise<CheckInResult> {
    this.requireAdmin();
    let payload: { r: string; e: string; u: string; x: number };
    try {
      if (!token.startsWith('dev.')) throw new Error();
      payload = JSON.parse(atob(token.slice(4)));
    } catch {
      throw new AppError('invalid-token', 'This QR code is not a valid E-Sync badge.');
    }
    if ((scannedAt ?? this.now()) > payload.x) {
      throw new AppError('expired-token', 'This badge QR has expired. Ask the student to refresh their pass.');
    }
    if (payload.e !== eventId) {
      throw new AppError('wrong-event', 'This badge is for a different event.');
    }
    const reg = this.store.value.registrations.find((r) => r.id === payload.r && r.uid === payload.u);
    if (!reg) throw new AppError('not-found', 'Registration no longer exists.');
    if (reg.status === 'Pending') {
      throw new AppError('locked', 'Registration is still pending admin confirmation.');
    }
    if (reg.status === 'Checked-in') return { registration: reg, alreadyCheckedIn: true };
    const updated = this.patchRegistration(reg.id, (r) => ({
      ...r,
      status: 'Checked-in',
      checkedInAt: new Date(this.now()).toISOString()
    }));
    return { registration: updated, alreadyCheckedIn: false };
  }

  // ---- helpers ----

  private addRegistration(
    student: AppUser,
    eventId: string,
    status: RegistrationStatus = 'Pending'
  ): Registration {
    const s = this.store.value;
    const event = s.events.find((e) => e.id === eventId);
    if (!event) throw new AppError('not-found', 'Event no longer exists.');
    const id = registrationId(eventId, student.uid);
    if (s.registrations.some((r) => r.id === id)) {
      throw new AppError('already-registered', `Already registered for ${event.title}.`);
    }
    if (count(s.registrations, eventId) >= event.capacity) {
      throw new AppError('event-full', `${event.title} has reached maximum capacity.`);
    }
    const reg: Registration = {
      id,
      uid: student.uid,
      eventId,
      studentName: `${student.firstName} ${student.lastName}`.trim(),
      studentNumber: student.studentNumber,
      avatarUrl: student.avatarUrl,
      status,
      registeredAt: new Date(this.now()).toISOString()
    };
    this.store.update((st) => ({ ...st, registrations: [...st.registrations, reg] }));
    return reg;
  }

  private patchRegistration(regId: string, fn: (r: Registration) => Registration): Registration {
    let updated: Registration | undefined;
    this.store.update((s) => ({
      ...s,
      registrations: s.registrations.map((r) => (r.id === regId ? (updated = fn(r)) : r))
    }));
    if (!updated) throw new AppError('not-found', 'Registration not found.');
    return updated;
  }

  private requireUser(): AppUser {
    const s = this.store.value;
    const user = s.accounts.find((a) => a.user.uid === s.sessionUid)?.user;
    if (!user) throw new AppError('permission-denied', 'Please sign in again.');
    return user;
  }

  private requireAdmin(): AppUser {
    const user = this.requireUser();
    if (user.role !== 'admin') throw new AppError('permission-denied', 'Administrator access required.');
    return user;
  }
}

function count(regs: Registration[], eventId: string): number {
  return regs.filter((r) => r.eventId === eventId).length;
}
