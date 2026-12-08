import { analyticsPerEvent, hasCapacity, overallCheckInPct, remainingSlots, summaryMetrics } from './analytics';
import { EsyncEvent, Registration } from '../models';

const event: EsyncEvent = {
  id: 'e1',
  title: 'Web Design',
  category: 'Design',
  date: '2026-12-12',
  time: '09:00 AM - 12:00 PM',
  venue: 'Lab',
  capacity: 2,
  description: ''
};
const reg = (uid: string, status: Registration['status'] = 'Registered', checkedInAt?: string): Registration => ({
  id: `e1_${uid}`,
  uid,
  eventId: 'e1',
  studentName: uid,
  status,
  registeredAt: '2026-12-01T00:00:00Z',
  checkedInAt
});

describe('capacity & analytics', () => {
  it('uses the server counter when no registrations are given', () => {
    expect(remainingSlots({ ...event, registeredCount: 1 })).toBe(1);
    expect(remainingSlots({ ...event, registeredCount: 5 })).toBe(0);
    expect(hasCapacity({ ...event, registeredCount: 2 })).toBe(false);
    expect(hasCapacity({ ...event })).toBe(true);
  });

  it('counts registrations when provided', () => {
    expect(remainingSlots(event, [reg('a')])).toBe(1);
    expect(remainingSlots(event, [reg('a'), reg('b'), reg('c')])).toBe(0);
  });

  it('computes per-event fill and check-in percentages', () => {
    const [item] = analyticsPerEvent([event], [reg('a', 'Checked-in', '2026-12-12T01:00:00Z'), reg('b')]);
    expect(item).toMatchObject({
      registeredCount: 2,
      checkedInCount: 1,
      pendingCount: 1,
      remainingSlots: 0,
      fillRatePct: 100,
      checkInPct: 50,
      pendingPct: 50
    });
    expect(overallCheckInPct([])).toBe(0);
  });

  it('counts "checked-in today" by local calendar date, not UTC', () => {
    // 2026-12-12 07:30 in UTC+8 is 2026-12-11 23:30 UTC.
    const now = new Date(2026, 11, 12, 10, 0, 0);
    const earlyToday = new Date(2026, 11, 12, 0, 30, 0).toISOString();
    const yesterday = new Date(2026, 11, 11, 23, 0, 0).toISOString();
    const metrics = summaryMetrics(
      [event],
      [reg('a', 'Checked-in', earlyToday), reg('b', 'Checked-in', yesterday), reg('c')],
      now
    );
    expect(metrics).toEqual({ registeredStudentsCount: 3, activeEventsCount: 1, checkedInTodayCount: 1 });
  });
});
