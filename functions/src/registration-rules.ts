/** Pure business rules shared by the callable functions (unit-tested without emulators). */

export interface EventDoc {
  title: string;
  capacity: number;
  registeredCount?: number;
}

export interface RegistrationDoc {
  uid: string;
  eventId: string;
  status: 'Pending' | 'Registered' | 'Checked-in';
}

export type RuleViolation =
  | { code: 'not-found'; message: string }
  | { code: 'already-exists'; message: string }
  | { code: 'resource-exhausted'; message: string }
  | { code: 'failed-precondition'; message: string };

export function registrationId(eventId: string, uid: string): string {
  return `${eventId}_${uid}`;
}

export function checkCanRegister(
  event: EventDoc | undefined,
  existing: RegistrationDoc | undefined
): RuleViolation | null {
  if (!event) return { code: 'not-found', message: 'Event no longer exists.' };
  if (existing) return { code: 'already-exists', message: `Already registered for ${event.title}.` };
  if ((event.registeredCount ?? 0) >= event.capacity) {
    return { code: 'resource-exhausted', message: `${event.title} has reached maximum capacity.` };
  }
  return null;
}

export function checkCanCancel(existing: RegistrationDoc | undefined): RuleViolation | null {
  if (!existing) return { code: 'not-found', message: 'Registration not found.' };
  if (existing.status === 'Checked-in') {
    return {
      code: 'failed-precondition',
      message: 'You are already checked in; this registration can no longer be cancelled.'
    };
  }
  return null;
}

export const STUDENT_NUMBER_PATTERN = /^\d{2}-\d{4,6}$/;

export function isNonEmptyString(v: unknown, max = 200): v is string {
  return typeof v === 'string' && v.trim().length > 0 && v.length <= max;
}
