import { buildStudentSchedule, eventsOverlap, findConflicts, parseSingleTimeMinutes, parseTimeRangeMinutes } from './schedule';
import { EsyncEvent, Registration } from '../models';

const evt = (id: string, date: string, time: string): EsyncEvent => ({
  id,
  title: id.toUpperCase(),
  category: 'Test',
  date,
  time,
  venue: 'Lab',
  capacity: 10,
  description: ''
});
const reg = (eventId: string): Registration => ({
  id: `${eventId}_u1`,
  uid: 'u1',
  eventId,
  studentName: 'Juan',
  status: 'Registered',
  registeredAt: '2026-12-01T00:00:00Z'
});

describe('schedule domain', () => {
  it('parses 12-hour times including noon and midnight', () => {
    expect(parseSingleTimeMinutes('12:00 AM')).toBe(0);
    expect(parseSingleTimeMinutes('12:30 PM')).toBe(12 * 60 + 30);
    expect(parseSingleTimeMinutes('01:15 PM')).toBe(13 * 60 + 15);
    expect(parseTimeRangeMinutes('08:30 AM - 11:30 AM')).toEqual({ start: 510, end: 690 });
  });

  it('defaults to a 60 minute slot for open-ended or inverted ranges', () => {
    expect(parseTimeRangeMinutes('09:00 AM')).toEqual({ start: 540, end: 600 });
    expect(parseTimeRangeMinutes('10:00 AM - 09:00 AM')).toEqual({ start: 600, end: 660 });
  });

  it('detects overlaps only on the same date and treats touching ranges as non-overlapping', () => {
    const a = evt('a', '2026-12-12', '08:30 AM - 11:30 AM');
    expect(eventsOverlap(a, evt('b', '2026-12-12', '11:00 AM - 12:00 PM'))).toBe(true);
    expect(eventsOverlap(a, evt('c', '2026-12-12', '11:30 AM - 12:30 PM'))).toBe(false);
    expect(eventsOverlap(a, evt('d', '2026-12-13', '08:30 AM - 11:30 AM'))).toBe(false);
  });

  it('builds a chronological schedule and flags both sides of a conflict', () => {
    const events = [
      evt('late', '2026-12-13', '09:00 AM - 10:00 AM'),
      evt('x', '2026-12-12', '01:00 PM - 03:00 PM'),
      evt('y', '2026-12-12', '02:00 PM - 04:00 PM'),
      evt('unregistered', '2026-12-12', '01:00 PM - 03:00 PM')
    ];
    const items = buildStudentSchedule([reg('late'), reg('y'), reg('x'), reg('missing-event')], events);
    expect(items.map((i) => i.event.id)).toEqual(['x', 'y', 'late']);
    expect(items[0].conflictWithTitles).toEqual(['Y']);
    expect(items[1].conflictWithTitles).toEqual(['X']);
    expect(items[2].hasConflict).toBe(false);
  });

  it('findConflicts ignores the candidate itself', () => {
    const a = evt('a', '2026-12-12', '09:00 AM - 10:00 AM');
    expect(findConflicts(a, [a, evt('b', '2026-12-12', '09:30 AM - 10:30 AM')])).toEqual(['B']);
  });
});
