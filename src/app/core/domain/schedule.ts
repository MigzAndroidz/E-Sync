import { EsyncEvent, Registration, StudentScheduleItem } from '../models';

export interface MinuteRange {
  start: number;
  end: number;
}

/** Parses '08:30 AM - 11:30 AM' into minutes since midnight. Unknown formats default to 08:00 + 60m. */
export function parseTimeRangeMinutes(timeStr: string): MinuteRange {
  const parts = (timeStr || '').split('-').map((p) => p.trim());
  const start = parseSingleTimeMinutes(parts[0] || '08:00 AM');
  const end = parts[1] ? parseSingleTimeMinutes(parts[1]) : start + 60;
  return { start, end: end > start ? end : start + 60 };
}

export function parseSingleTimeMinutes(value: string): number {
  const match = value.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!match) return 8 * 60;
  let hours = parseInt(match[1], 10);
  const mins = parseInt(match[2], 10);
  const meridiem = (match[3] || '').toUpperCase();
  if (meridiem === 'PM' && hours < 12) hours += 12;
  if (meridiem === 'AM' && hours === 12) hours = 0;
  return hours * 60 + mins;
}

export function eventsOverlap(a: EsyncEvent, b: EsyncEvent): boolean {
  if (a.date !== b.date) return false;
  const ra = parseTimeRangeMinutes(a.time);
  const rb = parseTimeRangeMinutes(b.time);
  return ra.start < rb.end && rb.start < ra.end;
}

/** Joins a student's registrations with events, sorts chronologically and flags time conflicts. */
export function buildStudentSchedule(
  registrations: Registration[],
  events: EsyncEvent[]
): StudentScheduleItem[] {
  const eventMap = new Map(events.map((e) => [e.id, e]));
  const items: StudentScheduleItem[] = [];
  for (const registration of registrations) {
    const event = eventMap.get(registration.eventId);
    if (event) items.push({ registration, event, hasConflict: false, conflictWithTitles: [] });
  }

  items.sort((a, b) => {
    const dateCmp = a.event.date.localeCompare(b.event.date);
    if (dateCmp !== 0) return dateCmp;
    return parseTimeRangeMinutes(a.event.time).start - parseTimeRangeMinutes(b.event.time).start;
  });

  for (let i = 0; i < items.length; i++) {
    for (let j = 0; j < items.length; j++) {
      if (i !== j && eventsOverlap(items[i].event, items[j].event)) {
        items[i].hasConflict = true;
        items[i].conflictWithTitles.push(items[j].event.title);
      }
    }
  }
  return items;
}

/** Titles of already-registered events that would clash with `candidate`. */
export function findConflicts(candidate: EsyncEvent, registeredEvents: EsyncEvent[]): string[] {
  return registeredEvents
    .filter((e) => e.id !== candidate.id && eventsOverlap(candidate, e))
    .map((e) => e.title);
}
