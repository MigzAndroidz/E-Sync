import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { SafeUser } from './auth';

export type RegistrationStatus = 'Registered' | 'Checked-in';

export interface ITlympicsEvent {
  id: string;
  title: string;
  category: string;
  date: string; // YYYY-MM-DD
  time: string; // e.g. '08:30 AM - 11:30 AM'
  venue: string;
  capacity: number;
  description: string;
}

export interface EventRegistration {
  id: string;
  studentId: string;
  studentNumber?: string;
  studentName: string;
  badgeId: string;
  avatarUrl?: string;
  eventId: string;
  status: RegistrationStatus;
  registeredAt: string;
  checkedInAt?: string;
}

export interface StudentScheduleItem {
  registration: EventRegistration;
  event: ITlympicsEvent;
  hasConflict: boolean;
  conflictWithTitles: string[];
}

export interface EventAnalyticsItem {
  event: ITlympicsEvent;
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

const EVENTS_STORAGE_KEY = 'esync_events';
const REGISTRATIONS_STORAGE_KEY = 'esync_registrations';
const PROFILES_STORAGE_KEY = 'esync_user_profiles';

export const OFFICIAL_ITLYMPICS_EVENTS: ITlympicsEvent[] = [
  {
    id: 'evt_pc_assembly',
    title: 'PC Assembly and Disassembly',
    category: 'Hardware',
    date: '2026-12-12',
    time: '08:30 AM - 11:30 AM',
    venue: 'Hardware Lab 101',
    capacity: 30,
    description:
      'Timed precision hardware build, cable management, and POST troubleshooting challenge.'
  },
  {
    id: 'evt_database',
    title: 'Database Programming',
    category: 'Programming',
    date: '2026-12-12',
    time: '09:00 AM - 12:00 PM',
    venue: 'PLV Computer Lab 202',
    capacity: 40,
    description:
      'Relational schema normalization, complex SQL querying, and stored-procedure optimization.'
  },
  {
    id: 'evt_web_design',
    title: 'Web Design',
    category: 'Web & UI',
    date: '2026-12-12',
    time: '10:00 AM - 01:00 PM',
    venue: 'Innovation Lab 301',
    capacity: 40,
    description:
      'Responsive front-end design and accessibility implementation from a surprise event brief.'
  },
  {
    id: 'evt_pc_networking',
    title: 'PC Networking',
    category: 'Networking',
    date: '2026-12-12',
    time: '01:00 PM - 04:00 PM',
    venue: 'Networking Lab 402',
    capacity: 30,
    description:
      'Structured cabling, subnetting, router/switch VLAN configuration, and connectivity diagnostics.'
  },
  {
    id: 'evt_java',
    title: 'Java Programming',
    category: 'Programming',
    date: '2026-12-12',
    time: '01:30 PM - 04:30 PM',
    venue: 'PLV Computer Lab 204',
    capacity: 45,
    description:
      'Object-oriented algorithmic problem solving and data structure challenges in Java.'
  },
  {
    id: 'evt_csharp',
    title: 'C# Programming',
    category: 'Programming',
    date: '2026-12-12',
    time: '02:00 PM - 05:00 PM',
    venue: 'PLV Computer Lab 205',
    capacity: 40,
    description:
      '.NET application logic, LINQ data processing, and clean software engineering challenges in C#.'
  },
  {
    id: 'evt_python',
    title: 'Python Programming',
    category: 'Programming',
    date: '2026-12-13',
    time: '08:30 AM - 11:30 AM',
    venue: 'Innovation Lab 302',
    capacity: 50,
    description:
      'Fast-paced computational challenges, automation scripting, and algorithmic problem solving in Python.'
  },
  {
    id: 'evt_quiz_bee',
    title: 'IT Quiz Bee',
    category: 'Academic',
    date: '2026-12-13',
    time: '09:00 AM - 12:00 PM',
    venue: 'VITS Auditorium',
    capacity: 60,
    description:
      'Multi-round collegiate trivia covering CS fundamentals, networking, AI, and emerging tech.'
  },
  {
    id: 'evt_cybersecurity',
    title: 'Cybersecurity',
    category: 'Security',
    date: '2026-12-13',
    time: '01:00 PM - 04:30 PM',
    venue: 'Security Operations Lab 401',
    capacity: 30,
    description:
      'Capture-the-flag defensive and offensive security challenges across web, crypto, and forensics.'
  },
  {
    id: 'evt_linux_admin',
    title: 'Linux Administration',
    category: 'Systems',
    date: '2026-12-13',
    time: '01:30 PM - 04:30 PM',
    venue: 'Systems Lab 305',
    capacity: 30,
    description:
      'Server hardening, bash scripting, systemd service management, and permissions troubleshooting.'
  },
  {
    id: 'evt_motion_graphics',
    title: 'Motion Graphics',
    category: 'Multimedia',
    date: '2026-12-14',
    time: '08:30 AM - 12:00 PM',
    venue: 'Multimedia Studio A',
    capacity: 30,
    description:
      'Keyframe animation, kinetic typography, and visual storytelling under a 3.5-hour sprint.'
  },
  {
    id: 'evt_digital_poster',
    title: 'Digital Poster Making',
    category: 'Multimedia',
    date: '2026-12-14',
    time: '09:00 AM - 12:00 PM',
    venue: 'Multimedia Studio B',
    capacity: 35,
    description:
      'Original digital illustration and layout composition centered on the ITlympics theme.'
  },
  {
    id: 'evt_battle_bands',
    title: 'Battle of the Bands',
    category: 'Culture & Arts',
    date: '2026-12-14',
    time: '05:30 PM - 08:30 PM',
    venue: 'University Covered Court',
    capacity: 80,
    description:
      'Live musical showcase featuring student bands from participating IT departments.'
  },
  {
    id: 'evt_gamecon',
    title: 'GameCon',
    category: 'Esports',
    date: '2026-12-14',
    time: '01:00 PM - 05:00 PM',
    venue: 'E-Sports Arena Hall',
    capacity: 64,
    description:
      'Competitive collegiate esports tournament brackets and live shoutcasted finals.'
  },
  {
    id: 'evt_film_fest',
    title: 'IT Film Fest',
    category: 'Multimedia',
    date: '2026-12-14',
    time: '02:00 PM - 05:30 PM',
    venue: 'AVR Main Theater',
    capacity: 100,
    description:
      'Short film screening and judging celebrating creative tech narratives by IT students.'
  }
];

function buildInitialRegistrations(): EventRegistration[] {
  const nowIso = new Date().toISOString();
  return [
    {
      id: 'reg_seed_001',
      studentId: 'esync_stu_002',
      studentNumber: '21-0456',
      studentName: 'Maria Santos',
      badgeId: 'esync_stu_002',
      eventId: 'evt_web_design',
      status: 'Checked-in',
      registeredAt: nowIso,
      checkedInAt: nowIso
    },
    {
      id: 'reg_seed_002',
      studentId: 'esync_stu_003',
      studentNumber: '22-0789',
      studentName: 'Carlo Reyes',
      badgeId: 'esync_stu_003',
      eventId: 'evt_gamecon',
      status: 'Registered',
      registeredAt: nowIso
    }
  ];
}

@Injectable({
  providedIn: 'root'
})
export class EventService {
  private readonly eventsSubject = new BehaviorSubject<ITlympicsEvent[]>(this.loadEvents());
  private readonly registrationsSubject = new BehaviorSubject<EventRegistration[]>(
    this.loadRegistrations(this.eventsSubject.value)
  );

  readonly events$ = this.eventsSubject.asObservable();
  readonly registrations$ = this.registrationsSubject.asObservable();

  get eventsSnapshot(): ITlympicsEvent[] {
    return this.eventsSubject.value;
  }

  get registrationsSnapshot(): EventRegistration[] {
    return this.registrationsSubject.value;
  }

  private loadEvents(): ITlympicsEvent[] {
    try {
      const raw = localStorage.getItem(EVENTS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ITlympicsEvent[];
        // Upgrade older 5-event seed (which lacked descriptions) to the 15 official events
        const hasDescriptions =
          Array.isArray(parsed) &&
          parsed.length > 0 &&
          parsed.every((e) => typeof e.description === 'string' && e.description.length > 0);
        if (hasDescriptions) {
          return parsed;
        }
      }
      localStorage.setItem(EVENTS_STORAGE_KEY, JSON.stringify(OFFICIAL_ITLYMPICS_EVENTS));
      return [...OFFICIAL_ITLYMPICS_EVENTS];
    } catch {
      return [...OFFICIAL_ITLYMPICS_EVENTS];
    }
  }

  private loadRegistrations(validEvents: ITlympicsEvent[]): EventRegistration[] {
    const validIds = new Set(validEvents.map((e) => e.id));
    const profileMap = this.getProfileMap();
    try {
      const raw = localStorage.getItem(REGISTRATIONS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as EventRegistration[];
        if (Array.isArray(parsed)) {
          const validOnly = parsed
            .filter((r) => validIds.has(r.eventId))
            .map((r) => ({
              ...r,
              avatarUrl: r.avatarUrl || profileMap[r.studentId]?.avatarUrl
            }));
          if (validOnly.length > 0 || parsed.length === 0) {
            return validOnly;
          }
        }
      }
      const seeded = buildInitialRegistrations();
      localStorage.setItem(REGISTRATIONS_STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    } catch {
      return buildInitialRegistrations();
    }
  }

  private getProfileMap(): Record<string, { avatarUrl?: string }> {
    try {
      const raw = localStorage.getItem(PROFILES_STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  private saveEvents(events: ITlympicsEvent[]): void {
    this.eventsSubject.next(events);
    try {
      localStorage.setItem(EVENTS_STORAGE_KEY, JSON.stringify(events));
    } catch (err) {
      console.error('Failed to persist events in localStorage', err);
    }
  }

  private saveRegistrations(registrations: EventRegistration[]): void {
    this.registrationsSubject.next(registrations);
    try {
      localStorage.setItem(REGISTRATIONS_STORAGE_KEY, JSON.stringify(registrations));
    } catch (err) {
      console.error('Failed to persist registrations in localStorage', err);
    }
  }

  /**
   * Sync uploaded/cleared profile picture across all matching participant registrations
   */
  syncStudentAvatar(studentId: string, avatarUrl?: string): void {
    const next = this.registrationsSubject.value.map((r) => {
      if (r.studentId !== studentId && r.badgeId !== studentId) return r;
      return { ...r, avatarUrl };
    });
    this.saveRegistrations(next);
  }

  getRegistrationsForStudent(studentId: string): EventRegistration[] {
    return this.registrationsSubject.value.filter((r) => r.studentId === studentId);
  }

  isStudentRegistered(studentId: string, eventId: string): boolean {
    return this.registrationsSubject.value.some(
      (r) => r.studentId === studentId && r.eventId === eventId
    );
  }

  getRemainingSlots(eventId: string): number {
    const evt = this.eventsSubject.value.find((e) => e.id === eventId);
    if (!evt) return 0;
    const count = this.registrationsSubject.value.filter((r) => r.eventId === eventId).length;
    return Math.max(0, evt.capacity - count);
  }

  registerStudent(
    student: SafeUser,
    eventId: string
  ): { ok: boolean; message: string; registration?: EventRegistration } {
    const evt = this.eventsSubject.value.find((e) => e.id === eventId);
    if (!evt) {
      return { ok: false, message: 'Event no longer exists.' };
    }

    if (this.isStudentRegistered(student.id, eventId)) {
      return { ok: false, message: `You are already registered for ${evt.title}.` };
    }

    if (this.getRemainingSlots(eventId) <= 0) {
      return { ok: false, message: `${evt.title} has reached maximum capacity.` };
    }

    const profileMap = this.getProfileMap();
    const resolvedAvatar =
      student.avatarUrl ||
      profileMap[student.id]?.avatarUrl ||
      profileMap[student.email.toLowerCase()]?.avatarUrl;

    const registration: EventRegistration = {
      id: 'reg_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      studentId: student.id,
      studentNumber: student.studentNumber,
      studentName: `${student.firstName} ${student.lastName}`.trim(),
      badgeId: student.id,
      avatarUrl: resolvedAvatar,
      eventId,
      status: 'Registered',
      registeredAt: new Date().toISOString()
    };

    this.saveRegistrations([...this.registrationsSubject.value, registration]);
    return {
      ok: true,
      message: `Registered for ${evt.title}!`,
      registration
    };
  }

  /**
   * Admin manual participant registration (Create)
   */
  createRegistrationManual(input: {
    studentId: string;
    studentNumber?: string;
    studentName: string;
    badgeId?: string;
    avatarUrl?: string;
    eventId: string;
    status?: RegistrationStatus;
  }): { ok: boolean; message: string; registration?: EventRegistration } {
    const evt = this.eventsSubject.value.find((e) => e.id === input.eventId);
    if (!evt) {
      return { ok: false, message: 'Selected event does not exist.' };
    }

    const cleanStudentId = input.studentId.trim();
    if (this.isStudentRegistered(cleanStudentId, input.eventId)) {
      return {
        ok: false,
        message: `${input.studentName} is already registered for ${evt.title}.`
      };
    }

    if (this.getRemainingSlots(input.eventId) <= 0) {
      return { ok: false, message: `${evt.title} has reached maximum capacity.` };
    }

    const status: RegistrationStatus = input.status || 'Registered';
    const profileMap = this.getProfileMap();
    const registration: EventRegistration = {
      id: 'reg_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      studentId: cleanStudentId,
      studentNumber: input.studentNumber?.trim() || undefined,
      studentName: input.studentName.trim(),
      badgeId: (input.badgeId || cleanStudentId).trim(),
      avatarUrl: input.avatarUrl || profileMap[cleanStudentId]?.avatarUrl,
      eventId: input.eventId,
      status,
      registeredAt: new Date().toISOString(),
      checkedInAt: status === 'Checked-in' ? new Date().toISOString() : undefined
    };

    this.saveRegistrations([...this.registrationsSubject.value, registration]);
    return {
      ok: true,
      message: `Added ${registration.studentName} to ${evt.title}.`,
      registration
    };
  }

  /**
   * Admin participant registration edit (Update)
   */
  updateRegistration(
    registrationId: string,
    patch: Partial<
      Pick<EventRegistration, 'studentName' | 'studentNumber' | 'badgeId' | 'eventId' | 'status'>
    >
  ): EventRegistration | null {
    let updatedItem: EventRegistration | null = null;
    const next = this.registrationsSubject.value.map((r) => {
      if (r.id !== registrationId) return r;
      const nextStatus = patch.status ?? r.status;
      updatedItem = {
        ...r,
        ...patch,
        studentName: patch.studentName !== undefined ? patch.studentName.trim() : r.studentName,
        studentNumber:
          patch.studentNumber !== undefined ? patch.studentNumber.trim() || undefined : r.studentNumber,
        badgeId: patch.badgeId !== undefined ? patch.badgeId.trim() : r.badgeId,
        status: nextStatus,
        checkedInAt:
          nextStatus === 'Checked-in' ? r.checkedInAt || new Date().toISOString() : undefined
      };
      return updatedItem;
    });
    this.saveRegistrations(next);
    return updatedItem;
  }

  cancelRegistration(studentId: string, eventId: string): { ok: boolean; message: string } {
    const existing = this.registrationsSubject.value.find(
      (r) => r.studentId === studentId && r.eventId === eventId
    );
    if (!existing) {
      return { ok: false, message: 'Registration not found.' };
    }
    const evt = this.eventsSubject.value.find((e) => e.id === eventId);
    const updated = this.registrationsSubject.value.filter((r) => r.id !== existing.id);
    this.saveRegistrations(updated);
    return {
      ok: true,
      message: `Cancelled registration for ${evt?.title || 'event'}.`
    };
  }

  removeRegistrationById(registrationId: string): void {
    const updated = this.registrationsSubject.value.filter((r) => r.id !== registrationId);
    this.saveRegistrations(updated);
  }

  setRegistrationStatus(
    registrationId: string,
    status: RegistrationStatus
  ): EventRegistration | null {
    return this.updateRegistration(registrationId, { status });
  }

  findRegistrationsByBadge(badgeQuery: string): EventRegistration[] {
    const q = badgeQuery.trim().toLowerCase();
    if (!q) return [];
    const profileMap = this.getProfileMap();
    return this.registrationsSubject.value
      .filter(
        (r) =>
          r.badgeId.toLowerCase() === q ||
          r.studentId.toLowerCase() === q ||
          (r.studentNumber && r.studentNumber.toLowerCase() === q)
      )
      .map((r) => ({
        ...r,
        avatarUrl: r.avatarUrl || profileMap[r.studentId]?.avatarUrl
      }));
  }

  checkInByBadgeId(badgeQuery: string, eventId?: string): EventRegistration[] {
    const q = badgeQuery.trim().toLowerCase();
    if (!q) return [];
    const nowIso = new Date().toISOString();
    const updatedRows: EventRegistration[] = [];

    const next = this.registrationsSubject.value.map((r) => {
      const idMatch =
        r.badgeId.toLowerCase() === q ||
        r.studentId.toLowerCase() === q ||
        (r.studentNumber && r.studentNumber.toLowerCase() === q);

      if (!idMatch) return r;
      if (eventId && r.eventId !== eventId) return r;

      const updated: EventRegistration = {
        ...r,
        status: 'Checked-in',
        checkedInAt: r.checkedInAt || nowIso
      };
      updatedRows.push(updated);
      return updated;
    });

    if (updatedRows.length > 0) {
      this.saveRegistrations(next);
    }
    return updatedRows;
  }

  createEvent(input: Omit<ITlympicsEvent, 'id'>): ITlympicsEvent {
    const created: ITlympicsEvent = {
      id: 'evt_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      title: input.title.trim(),
      category: input.category.trim(),
      date: input.date.trim(),
      time: input.time.trim(),
      venue: input.venue.trim(),
      capacity: Math.max(1, Number(input.capacity) || 1),
      description: (input.description || '').trim()
    };
    this.saveEvents([...this.eventsSubject.value, created]);
    return created;
  }

  updateEvent(
    eventId: string,
    patch: Partial<Omit<ITlympicsEvent, 'id'>>
  ): ITlympicsEvent | null {
    let updatedEvt: ITlympicsEvent | null = null;
    const next = this.eventsSubject.value.map((e) => {
      if (e.id !== eventId) return e;
      updatedEvt = {
        ...e,
        ...patch,
        capacity: patch.capacity !== undefined ? Math.max(1, Number(patch.capacity) || 1) : e.capacity,
        description:
          patch.description !== undefined ? patch.description.trim() : e.description
      };
      return updatedEvt;
    });
    this.saveEvents(next);
    return updatedEvt;
  }

  deleteEvent(eventId: string): void {
    this.saveEvents(this.eventsSubject.value.filter((e) => e.id !== eventId));
    this.saveRegistrations(this.registrationsSubject.value.filter((r) => r.eventId !== eventId));
  }

  buildStudentSchedule(studentId: string): StudentScheduleItem[] {
    const eventMap = new Map(this.eventsSubject.value.map((e) => [e.id, e]));
    const items: StudentScheduleItem[] = [];

    for (const reg of this.getRegistrationsForStudent(studentId)) {
      const evt = eventMap.get(reg.eventId);
      if (evt) {
        items.push({
          registration: reg,
          event: evt,
          hasConflict: false,
          conflictWithTitles: []
        });
      }
    }

    items.sort((a, b) => {
      const dateCmp = a.event.date.localeCompare(b.event.date);
      if (dateCmp !== 0) return dateCmp;
      return parseTimeRangeMinutes(a.event.time).start - parseTimeRangeMinutes(b.event.time).start;
    });

    for (let i = 0; i < items.length; i++) {
      const a = items[i];
      const rangeA = parseTimeRangeMinutes(a.event.time);
      for (let j = 0; j < items.length; j++) {
        if (i === j) continue;
        const b = items[j];
        if (a.event.date !== b.event.date) continue;
        const rangeB = parseTimeRangeMinutes(b.event.time);
        if (rangeA.start < rangeB.end && rangeB.start < rangeA.end) {
          a.hasConflict = true;
          a.conflictWithTitles.push(b.event.title);
        }
      }
    }

    return items;
  }

  getSummaryMetrics(): AdminSummaryMetrics {
    const regs = this.registrationsSubject.value;
    const uniqueStudents = new Set(regs.map((r) => r.studentId));
    const todayDate = new Date().toISOString().slice(0, 10);

    const checkedInTodayCount = regs.filter((r) => {
      if (r.status !== 'Checked-in') return false;
      if (!r.checkedInAt) return true;
      return r.checkedInAt.slice(0, 10) === todayDate;
    }).length;

    return {
      registeredStudentsCount: uniqueStudents.size,
      activeEventsCount: this.eventsSubject.value.length,
      checkedInTodayCount
    };
  }

  getAnalyticsPerEvent(): EventAnalyticsItem[] {
    const regs = this.registrationsSubject.value;
    return this.eventsSubject.value.map((event) => {
      const eventRegs = regs.filter((r) => r.eventId === event.id);
      const registeredCount = eventRegs.length;
      const checkedInCount = eventRegs.filter((r) => r.status === 'Checked-in').length;
      const pendingCount = registeredCount - checkedInCount;
      const remainingSlots = Math.max(0, event.capacity - registeredCount);
      const fillRatePct =
        event.capacity > 0 ? Math.min(100, Math.round((registeredCount / event.capacity) * 100)) : 0;
      const checkInPct =
        registeredCount > 0 ? Math.round((checkedInCount / registeredCount) * 100) : 0;
      const pendingPct = registeredCount > 0 ? 100 - checkInPct : 0;

      return {
        event,
        registeredCount,
        checkedInCount,
        pendingCount,
        remainingSlots,
        fillRatePct,
        checkInPct,
        pendingPct
      };
    });
  }
}

function parseTimeRangeMinutes(timeStr: string): { start: number; end: number } {
  const parts = timeStr.split('-').map((p) => p.trim());
  const start = parseSingleTimeMinutes(parts[0] || '08:00 AM');
  const end = parts[1] ? parseSingleTimeMinutes(parts[1]) : start + 60;
  return { start, end: end > start ? end : start + 60 };
}

function parseSingleTimeMinutes(value: string): number {
  const match = value.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!match) return 8 * 60;
  let hours = parseInt(match[1], 10);
  const mins = parseInt(match[2], 10);
  const meridiem = (match[3] || '').toUpperCase();
  if (meridiem === 'PM' && hours < 12) hours += 12;
  if (meridiem === 'AM' && hours === 12) hours = 0;
  return hours * 60 + mins;
}
