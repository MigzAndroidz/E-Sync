export type UserRole = 'student' | 'admin';

/** Public profile of a signed-in user (never contains credentials). */
export interface AppUser {
  uid: string;
  firstName: string;
  lastName: string;
  studentNumber?: string;
  email: string;
  role: UserRole;
  avatarUrl?: string;
  createdAt: string;
}

export interface EsyncEvent {
  id: string;
  title: string;
  category: string;
  /** YYYY-MM-DD */
  date: string;
  /** e.g. '08:30 AM - 11:30 AM' */
  time: string;
  venue: string;
  capacity: number;
  description: string;
  /** Maintained server-side; number of active registrations. */
  registeredCount?: number;
}

export type EventInput = Omit<EsyncEvent, 'id' | 'registeredCount'>;

export type RegistrationStatus = 'Pending' | 'Registered' | 'Checked-in';

export interface Registration {
  /** Deterministic id: `${eventId}_${uid}` (one registration per student per event). */
  id: string;
  uid: string;
  eventId: string;
  studentName: string;
  studentNumber?: string;
  avatarUrl?: string;
  status: RegistrationStatus;
  registeredAt: string;
  checkedInAt?: string;
}

export interface RegisterUserData {
  firstName: string;
  lastName: string;
  studentNumber: string;
  email: string;
  password: string;
}

export interface StudentScheduleItem {
  registration: Registration;
  event: EsyncEvent;
  hasConflict: boolean;
  conflictWithTitles: string[];
}

export interface EventAnalyticsItem {
  event: EsyncEvent;
  registeredCount: number;
  checkedInCount: number;
  pendingCount: number;
  remainingSlots: number;
  fillRatePct: number;
  checkInPct: number;
  pendingPct: number;
}

export interface AdminSummaryMetrics {
  registeredStudentsCount: number;
  activeEventsCount: number;
  checkedInTodayCount: number;
}

export function registrationId(eventId: string, uid: string): string {
  return `${eventId}_${uid}`;
}
