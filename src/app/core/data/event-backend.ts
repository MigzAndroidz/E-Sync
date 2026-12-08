import { Observable } from 'rxjs';
import { AppError } from './app-error';
import { EsyncEvent, EventInput, Registration, RegistrationStatus } from '../models';

export interface BadgeToken {
  token: string;
  /**
   * Epoch millis when the token stops being accepted (Blaze: short-lived signed token that the
   * pass refreshes). Undefined for static, revocable tokens (Spark plan mode).
   */
  expiresAt?: number;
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
  /** Whether admins can revoke / reissue individual badges (Spark mode). */
  readonly supportsBadgeRevocation: boolean = false;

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
  /** Admin: revoke the current badge of a registration (only when supportsBadgeRevocation). */
  revokeBadge(registrationId: string): Promise<void> {
    return Promise.reject(new AppError('invalid-argument', `Badge revocation is not available (${registrationId}).`));
  }
  /** Admin: issue a new badge and revoke the old one (only when supportsBadgeRevocation). */
  regenerateBadge(registrationId: string): Promise<void> {
    return Promise.reject(new AppError('invalid-argument', `Badge reissue is not available (${registrationId}).`));
  }
  /** Verifies a scanned badge token and checks the holder in for `eventId` only. */
  abstract checkInWithToken(token: string, eventId: string, scannedAt?: number): Promise<CheckInResult>;
}
