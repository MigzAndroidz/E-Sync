import { AdminSummaryMetrics, EsyncEvent, EventAnalyticsItem, Registration } from '../models';
import { localDateKey } from '../util/dates';

export function countRegistrations(eventId: string, registrations: Registration[]): number {
  return registrations.filter((r) => r.eventId === eventId).length;
}

/** Remaining capacity; prefers the server-maintained counter when present. */
export function remainingSlots(event: EsyncEvent, registrations?: Registration[]): number {
  const used =
    registrations !== undefined
      ? countRegistrations(event.id, registrations)
      : (event.registeredCount ?? 0);
  return Math.max(0, event.capacity - used);
}

export function hasCapacity(event: EsyncEvent, registrations?: Registration[]): boolean {
  return remainingSlots(event, registrations) > 0;
}

export function summaryMetrics(
  events: EsyncEvent[],
  registrations: Registration[],
  now: Date = new Date()
): AdminSummaryMetrics {
  const today = localDateKey(now);
  const checkedInTodayCount = registrations.filter(
    (r) =>
      r.status === 'Checked-in' && !!r.checkedInAt && localDateKey(new Date(r.checkedInAt)) === today
  ).length;
  return {
    registeredStudentsCount: new Set(registrations.map((r) => r.uid)).size,
    activeEventsCount: events.length,
    checkedInTodayCount
  };
}

export function analyticsPerEvent(
  events: EsyncEvent[],
  registrations: Registration[]
): EventAnalyticsItem[] {
  return events.map((event) => {
    const eventRegs = registrations.filter((r) => r.eventId === event.id);
    const registeredCount = eventRegs.length;
    const checkedInCount = eventRegs.filter((r) => r.status === 'Checked-in').length;
    const checkInPct = registeredCount > 0 ? Math.round((checkedInCount / registeredCount) * 100) : 0;
    return {
      event,
      registeredCount,
      checkedInCount,
      pendingCount: registeredCount - checkedInCount,
      remainingSlots: Math.max(0, event.capacity - registeredCount),
      fillRatePct:
        event.capacity > 0 ? Math.min(100, Math.round((registeredCount / event.capacity) * 100)) : 0,
      checkInPct,
      pendingPct: registeredCount > 0 ? 100 - checkInPct : 0
    };
  });
}

export function overallCheckInPct(registrations: Registration[]): number {
  if (registrations.length === 0) return 0;
  const checked = registrations.filter((r) => r.status === 'Checked-in').length;
  return Math.round((checked / registrations.length) * 100);
}
