import { createTestBackend, TestBackend } from '../test-backend';

/**
 * Contract tests for the event backend behaviour the UI relies on. The in-memory double
 * mirrors the Cloud Functions rules (capacity, duplicates, check-in binding/idempotency).
 */
describe('EventBackend contract (in-memory double)', () => {
  let b: TestBackend;

  beforeEach(async () => {
    b = createTestBackend();
    await b.auth.createAccount({ firstName: 'A', lastName: 'One', email: 'a@t.dev', role: 'student', studentNumber: '20-0001' }, 'password-a');
    await b.auth.createAccount({ firstName: 'B', lastName: 'Two', email: 'b@t.dev', role: 'student', studentNumber: '20-0002' }, 'password-b');
    await b.auth.createAccount({ firstName: 'Ad', lastName: 'Min', email: 'admin@t.dev', role: 'admin' }, 'password-admin');
  });

  it('enforces capacity and prevents duplicate registrations', async () => {
    await b.auth.signIn('admin@t.dev', 'password-admin');
    const evt = await b.events.createEvent({
      title: 'Tiny', category: 'X', date: '2026-12-12', time: '09:00 AM - 10:00 AM', venue: 'V', capacity: 1, description: ''
    });
    await b.auth.signIn('20-0001', 'password-a');
    await b.events.registerForEvent(evt.id);
    await expect(b.events.registerForEvent(evt.id)).rejects.toMatchObject({ code: 'already-registered' });
    await b.auth.signIn('20-0002', 'password-b');
    await expect(b.events.registerForEvent(evt.id)).rejects.toMatchObject({ code: 'event-full' });
  });

  it('only admins can manage events and registrations', async () => {
    await b.auth.signIn('20-0001', 'password-a');
    await expect(b.events.deleteEvent('evt_gamecon')).rejects.toMatchObject({ code: 'permission-denied' });
    await expect(b.events.adminSetStatus('x', 'Checked-in')).rejects.toMatchObject({ code: 'permission-denied' });
  });

  it('requires admin approval before issuing badge QR and checking in, and rejects expired/forged tokens', async () => {
    await b.auth.signIn('20-0001', 'password-a');
    const reg = await b.events.registerForEvent('evt_web_design');
    expect(reg.status).toBe('Pending');
    await expect(b.events.issueBadgeToken(reg.id)).rejects.toMatchObject({ code: 'permission-denied' });

    await b.auth.signIn('admin@t.dev', 'password-admin');
    await b.events.adminSetStatus(reg.id, 'Registered');

    await b.auth.signIn('20-0001', 'password-a');
    const { token, expiresAt } = await b.events.issueBadgeToken(reg.id);

    await b.auth.signIn('admin@t.dev', 'password-admin');
    await expect(b.events.checkInWithToken(token, 'evt_gamecon')).rejects.toMatchObject({ code: 'wrong-event' });
    await expect(b.events.checkInWithToken('garbage', 'evt_web_design')).rejects.toMatchObject({ code: 'invalid-token' });

    const first = await b.events.checkInWithToken(token, 'evt_web_design');
    expect(first.alreadyCheckedIn).toBe(false);
    expect(first.registration.status).toBe('Checked-in');
    const second = await b.events.checkInWithToken(token, 'evt_web_design');
    expect(second.alreadyCheckedIn).toBe(true);

    b.clock.now = expiresAt! + 1;
    await expect(b.events.checkInWithToken(token, 'evt_web_design')).rejects.toMatchObject({ code: 'expired-token' });
  });

  it('students cannot cancel after check-in', async () => {
    await b.auth.signIn('20-0001', 'password-a');
    const reg = await b.events.registerForEvent('evt_web_design');
    await b.auth.signIn('admin@t.dev', 'password-admin');
    await b.events.adminSetStatus(reg.id, 'Checked-in');
    await b.auth.signIn('20-0001', 'password-a');
    await expect(b.events.cancelRegistration('evt_web_design')).rejects.toMatchObject({ code: 'locked' });
  });

  it('self-registration always creates students and rejects duplicate student numbers', async () => {
    const user = await b.auth.register({ firstName: 'C', lastName: 'Three', email: 'c@t.dev', studentNumber: '20-0003', password: 'password-c' });
    expect(user.role).toBe('student');
    await expect(
      b.auth.register({ firstName: 'D', lastName: 'Four', email: 'd@t.dev', studentNumber: '20-0003', password: 'password-d' })
    ).rejects.toMatchObject({ code: 'student-number-in-use' });
  });
});
