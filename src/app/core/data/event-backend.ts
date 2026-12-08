import { Observable } from 'rxjs';
import { EsyncEvent, EventInput, Registration, RegistrationStatus } from '../models';

export interface BadgeToken {
  token: string;
  /** Epoch millis. */
  expiresAt: number;
}

export interface CheckInResult {
  registration: Registration;
  alreadyCheckedIn: boolean;
}

/**
 * Events / registrations / check-in backend. Capacity, duplicate prevention and
 * check-in verification are enforced by the implementation (server-side for Firebase).
 */
export abstract class EventBackend {
  abstract readonly events$: Observable<EsyncEvent[]>;
  abstract myRegistrations$(uid: string): Observable<Registration[]>;
  /** Admin only. */
  abstract allRegistrations$(): Observable<Registration[]>;

  // Student actions
  abstract registerForEvent(eventId: string): Promise<Registration>;
  abstract cancelRegistration(eventId: string): Promise<void>;
  abstract issueBadgeToken(registrationId: string): Promise<BadgeToken>;

  // Admin actions
  abstract createEvent(input: EventInput): Promise<EsyncEvent>;
  abstract updateEvent(eventId: string, patch: Partial<EventInput>): Promise<void>;
  abstract deleteEvent(eventId: string): Promise<void>;
  abstract adminAddRegistration(input: {
    studentNumber: string;
    eventId: string;
  }): Promise<Registration>;
  abstract adminRemoveRegistration(registrationId: string): Promise<void>;
  abstract adminSetStatus(registrationId: string, status: RegistrationStatus): Promise<void>;
  /** Verifies a scanned badge token and checks the holder in for `eventId` only. */
  abstract checkInWithToken(token: string, eventId: string, scannedAt?: number): Promise<CheckInResult>;
}
