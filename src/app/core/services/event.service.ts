import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { BadgeToken, CheckInResult, EventBackend } from '../data/event-backend';
import { EsyncEvent, EventInput, Registration, RegistrationStatus } from '../models';

/** UI-facing facade for events, registrations and check-in. */
@Injectable({ providedIn: 'root' })
export class EventService {
  private readonly backend = inject(EventBackend);

  readonly events$: Observable<EsyncEvent[]> = this.backend.events$;
  readonly supportsBadgeRevocation = this.backend.supportsBadgeRevocation;

  myRegistrations$(uid: string): Observable<Registration[]> {
    return this.backend.myRegistrations$(uid);
  }

  allRegistrations$(): Observable<Registration[]> {
    return this.backend.allRegistrations$();
  }

  register(eventId: string): Promise<Registration> {
    return this.backend.registerForEvent(eventId);
  }

  cancel(eventId: string): Promise<void> {
    return this.backend.cancelRegistration(eventId);
  }

  issueBadgeToken(registrationId: string): Promise<BadgeToken> {
    return this.backend.issueBadgeToken(registrationId);
  }

  createEvent(input: EventInput): Promise<EsyncEvent> {
    return this.backend.createEvent(input);
  }

  updateEvent(eventId: string, patch: Partial<EventInput>): Promise<void> {
    return this.backend.updateEvent(eventId, patch);
  }

  deleteEvent(eventId: string): Promise<void> {
    return this.backend.deleteEvent(eventId);
  }

  addRegistration(studentNumber: string, eventId: string): Promise<Registration> {
    return this.backend.adminAddRegistration({ studentNumber, eventId });
  }

  removeRegistration(registrationId: string): Promise<void> {
    return this.backend.adminRemoveRegistration(registrationId);
  }

  setStatus(registrationId: string, status: RegistrationStatus): Promise<void> {
    return this.backend.adminSetStatus(registrationId, status);
  }

  approveRegistration(registrationId: string): Promise<void> {
    return this.backend.adminSetStatus(registrationId, 'Registered');
  }

  revokeBadge(registrationId: string): Promise<void> {
    return this.backend.revokeBadge(registrationId);
  }

  regenerateBadge(registrationId: string): Promise<void> {
    return this.backend.regenerateBadge(registrationId);
  }

  checkIn(token: string, eventId: string, scannedAt?: number): Promise<CheckInResult> {
    return this.backend.checkInWithToken(token, eventId, scannedAt);
  }
}
