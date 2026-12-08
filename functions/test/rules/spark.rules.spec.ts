/**
 * Spark-plan mode: the app's own client-side operations (src/.../spark/spark-ops.ts) run against
 * the Firestore emulator with the real firestore.rules. Every attack below bypasses the app code
 * and writes directly, proving the rules (not the client) enforce the invariants.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, RulesTestEnvironment } from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  Firestore,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch
} from 'firebase/firestore';
import * as ops from '../../../src/app/core/data/firebase/spark/spark-ops';

let env: RulesTestEnvironment;

const event = (capacity: number) => ({
  title: 'Spark Event',
  category: 'Test',
  date: '2026-12-12',
  time: '09:00 AM - 10:00 AM',
  venue: 'Lab',
  capacity,
  description: '',
  registeredCount: 0
});

const ctx = (uid: string, claims: Record<string, unknown> = {}) =>
  env.authenticatedContext(uid, { email: `${uid}@test.dev`, ...claims }).firestore() as unknown as Firestore;
const adminDb = () => ctx('adm1');
const sn = (n: number) => `20-${String(1000 + n)}`;

async function seed(): Promise<void> {
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore();
    await setDoc(doc(db, 'admins/adm1'), { note: 'organizer' });
    await setDoc(doc(db, 'users/adm1'), { firstName: 'Ada', lastName: 'Admin', email: 'adm1@test.dev', role: 'student' });
    for (let i = 1; i <= 10; i++) {
      await setDoc(doc(db, `users/stu${i}`), {
        firstName: 'Student', lastName: String(i), studentNumber: sn(i), email: `stu${i}@test.dev`, role: 'student'
      });
      await setDoc(doc(db, `studentNumbers/${sn(i)}`), { uid: `stu${i}`, email: `stu${i}@test.dev` });
    }
    await setDoc(doc(db, 'events/e1'), event(2));
    await setDoc(doc(db, 'events/e2'), event(5));
    await setDoc(doc(db, 'events/small'), event(1));
    await setDoc(doc(db, 'events/race'), event(3));
  });
}

const me = (i: number): ops.StudentRef => ({ uid: `stu${i}`, studentName: `Student ${i}`, studentNumber: sn(i) });
const count = async (eventId: string) =>
  (await getDoc(doc(adminDb(), 'events', eventId))).data()?.['registeredCount'] as number;
const codeOf = (p: Promise<unknown>) => p.then(() => 'ok', (e: { code?: string }) => e.code ?? 'error');

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-esync-spark',
    firestore: { rules: readFileSync(resolve(__dirname, '../../../firestore.rules'), 'utf8') }
  });
});
afterAll(() => env?.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await seed();
});

describe('spark: registration + counter', () => {
  it('a student registers themselves as Pending; counter +1; badge unlocks after admin approval', async () => {
    const reg = await ops.registerStudent(ctx('stu1'), me(1), 'e1', 'Pending');
    expect(reg.id).toBe('e1_stu1');
    expect(reg.status).toBe('Pending');
    expect(await count('e1')).toBe(1);
    expect(await codeOf(ops.readOwnBadge(ctx('stu1'), 'e1_stu1'))).toBe('permission-denied');

    await ops.setRegistrationStatus(adminDb(), 'adm1', 'e1_stu1', 'Registered');
    const token = await ops.readOwnBadge(ctx('stu1'), 'e1_stu1');
    expect(token).toMatch(ops.BADGE_TOKEN_PATTERN);
    const badge = (await getDoc(doc(adminDb(), 'badges', token))).data();
    expect(badge).toMatchObject({ regId: 'e1_stu1', eventId: 'e1', uid: 'stu1', revoked: false });
  });

  it('cannot self-register directly as Registered or self-approve', async () => {
    await assertFails(ops.registerStudent(ctx('stu1'), me(1), 'e1', 'Registered'));
    await ops.registerStudent(ctx('stu1'), me(1), 'e1', 'Pending');
    await assertFails(updateDoc(doc(ctx('stu1'), 'registrations/e1_stu1'), { status: 'Registered' }));
  });

  it('cannot register someone else', async () => {
    await assertFails(ops.registerStudent(ctx('stu1'), me(2), 'e1'));
    expect(await count('e1')).toBe(0);
  });

  it('no duplicates: the deterministic id cannot be re-created or overwritten', async () => {
    await ops.registerStudent(ctx('stu1'), me(1), 'e1');
    expect(await codeOf(ops.registerStudent(ctx('stu1'), me(1), 'e1'))).toBe('already-registered');
    // Raw overwrite attempt with a fresh badge and another +1.
    const db = ctx('stu1');
    const token = ops.newBadgeToken();
    const b = writeBatch(db);
    b.set(doc(db, 'registrations/e1_stu1'), {
      uid: 'stu1', eventId: 'e1', studentName: 'x', studentNumber: sn(1), status: 'Pending',
      registeredAt: serverTimestamp(), checkedInAt: null, badge: token
    });
    b.set(doc(db, 'badges', token), { regId: 'e1_stu1', eventId: 'e1', uid: 'stu1', revoked: false, createdAt: serverTimestamp() });
    b.update(doc(db, 'events/e1'), { registeredCount: 2, lastRegChange: 'e1_stu1' });
    await assertFails(b.commit());
    expect(await count('e1')).toBe(1);
  });

  it('rejects counter tampering', async () => {
    const db = ctx('stu1');
    // +1 with no registration
    await assertFails(updateDoc(doc(db, 'events/e1'), { registeredCount: 1, lastRegChange: 'e1_stu1' }));
    // -1 to free a seat
    await ops.registerStudent(ctx('stu2'), me(2), 'e1');
    await assertFails(updateDoc(doc(db, 'events/e1'), { registeredCount: 0, lastRegChange: 'e1_stu2' }));
    // registration with +2, or without touching the counter
    for (const delta of [2, 0]) {
      const token = ops.newBadgeToken();
      const b = writeBatch(db);
      b.set(doc(db, 'registrations/e1_stu1'), {
        uid: 'stu1', eventId: 'e1', studentName: 'S', studentNumber: sn(1), status: 'Pending',
        registeredAt: serverTimestamp(), checkedInAt: null, badge: token
      });
      b.set(doc(db, 'badges', token), { regId: 'e1_stu1', eventId: 'e1', uid: 'stu1', revoked: false, createdAt: serverTimestamp() });
      b.update(doc(db, 'events/e1'), { registeredCount: 1 + delta, lastRegChange: 'e1_stu1' });
      await assertFails(b.commit());
    }
    // pre-checked-in registration
    const token = ops.newBadgeToken();
    const b = writeBatch(db);
    b.set(doc(db, 'registrations/e1_stu1'), {
      uid: 'stu1', eventId: 'e1', studentName: 'S', studentNumber: sn(1), status: 'Checked-in',
      registeredAt: serverTimestamp(), checkedInAt: null, badge: token
    });
    b.set(doc(db, 'badges', token), { regId: 'e1_stu1', eventId: 'e1', uid: 'stu1', revoked: false, createdAt: serverTimestamp() });
    b.update(doc(db, 'events/e1'), { registeredCount: 2, lastRegChange: 'e1_stu1' });
    await assertFails(b.commit());
    // admins can't hand-edit the counter either
    await assertFails(updateDoc(doc(adminDb(), 'events/e1'), { registeredCount: 0 }));
    expect(await count('e1')).toBe(1);
  });

  it('capacity cannot be exceeded', async () => {
    await ops.registerStudent(ctx('stu1'), me(1), 'small');
    expect(await codeOf(ops.registerStudent(ctx('stu2'), me(2), 'small'))).toBe('event-full');
    // Bypass the client check: raw write past capacity.
    const db = ctx('stu2');
    const token = ops.newBadgeToken();
    const b = writeBatch(db);
    b.set(doc(db, 'registrations/small_stu2'), {
      uid: 'stu2', eventId: 'small', studentName: 'S', studentNumber: sn(2), status: 'Pending',
      registeredAt: serverTimestamp(), checkedInAt: null, badge: token
    });
    b.set(doc(db, 'badges', token), { regId: 'small_stu2', eventId: 'small', uid: 'stu2', revoked: false, createdAt: serverTimestamp() });
    b.update(doc(db, 'events/small'), { registeredCount: 2, lastRegChange: 'small_stu2' });
    await assertFails(b.commit());
    expect(await count('small')).toBe(1);
  });

  it('concurrent registrations never over-book', async () => {
    const results = await Promise.all(
      Array.from({ length: 8 }, (_, i) => codeOf(ops.registerStudent(ctx(`stu${i + 1}`), me(i + 1), 'race')))
    );
    expect(results.filter((r) => r === 'ok')).toHaveLength(3);
    expect(await count('race')).toBe(3);
    const regs = await getDocs(collection(adminDb(), 'registrations'));
    expect(regs.docs.filter((d) => d.data()['eventId'] === 'race')).toHaveLength(3);
  });

  it('cancel decrements, removes the badge, and is locked after check-in', async () => {
    await ops.registerStudent(ctx('stu1'), me(1), 'e1', 'Pending');
    await ops.setRegistrationStatus(adminDb(), 'adm1', 'e1_stu1', 'Registered');
    const token = await ops.readOwnBadge(ctx('stu1'), 'e1_stu1');
    await ops.removeRegistration(ctx('stu1'), 'e1_stu1', { asAdmin: false, callerUid: 'stu1' });
    expect(await count('e1')).toBe(0);
    expect((await getDoc(doc(adminDb(), 'badges', token))).exists()).toBe(false);

    await ops.registerStudent(ctx('stu1'), me(1), 'e1', 'Pending');
    await ops.setRegistrationStatus(adminDb(), 'adm1', 'e1_stu1', 'Checked-in');
    expect(await codeOf(ops.removeRegistration(ctx('stu1'), 'e1_stu1', { asAdmin: false, callerUid: 'stu1' }))).toBe('locked');
    const db = ctx('stu1');
    const b = writeBatch(db);
    b.delete(doc(db, 'registrations/e1_stu1'));
    b.update(doc(db, 'events/e1'), { registeredCount: 0, lastRegChange: 'e1_stu1' });
    await assertFails(b.commit());
    // students can't cancel other people's registrations
    await ops.registerStudent(ctx('stu2'), me(2), 'e1');
    await assertFails(ops.removeRegistration(ctx('stu1'), 'e1_stu2', { asAdmin: true, callerUid: 'stu1' }));
  });

  it('admins add/remove existing students under the same counter rules', async () => {
    const s = await ops.studentByNumber(adminDb(), sn(3));
    await ops.registerStudent(adminDb(), s, 'e1', 'Registered');
    expect(await count('e1')).toBe(1);
    await ops.setRegistrationStatus(adminDb(), 'adm1', 'e1_stu3', 'Checked-in');
    await ops.removeRegistration(adminDb(), 'e1_stu3', { asAdmin: true, callerUid: 'adm1' });
    expect(await count('e1')).toBe(0);
    expect(await codeOf(ops.studentByNumber(adminDb(), '99-9999'))).toBe('not-found');
    // non-student accounts (no student number) can't be registered
    await assertFails(ops.registerStudent(adminDb(), { uid: 'adm1', studentName: 'Ada', studentNumber: '20-0000' }, 'e1', 'Registered'));
  });
});

describe('spark: badges + check-in', () => {
  beforeEach(async () => {
    await ops.registerStudent(ctx('stu1'), me(1), 'e1', 'Pending');
    await ops.registerStudent(ctx('stu2'), me(2), 'e1', 'Pending');
    await ops.setRegistrationStatus(adminDb(), 'adm1', 'e1_stu1', 'Registered');
    await ops.setRegistrationStatus(adminDb(), 'adm1', 'e1_stu2', 'Registered');
  });

  it('admin check-in is event-bound and idempotent', async () => {
    const token = await ops.readOwnBadge(ctx('stu1'), 'e1_stu1');
    expect(await codeOf(ops.checkInWithBadge(adminDb(), 'adm1', token, 'e2'))).toBe('wrong-event');
    expect(await codeOf(ops.checkInWithBadge(adminDb(), 'adm1', 'not-a-token', 'e1'))).toBe('invalid-token');
    expect(await codeOf(ops.checkInWithBadge(adminDb(), 'adm1', ops.newBadgeToken(), 'e1'))).toBe('invalid-token');
    const first = await ops.checkInWithBadge(adminDb(), 'adm1', token, 'e1');
    expect(first).toMatchObject({ alreadyCheckedIn: false, registration: { status: 'Checked-in', uid: 'stu1' } });
    const again = await ops.checkInWithBadge(adminDb(), 'adm1', token, 'e1', Date.now());
    expect(again.alreadyCheckedIn).toBe(true);
    expect((await getDoc(doc(adminDb(), 'checkins/e1_stu1'))).data()).toMatchObject({ by: 'adm1', method: 'qr' });
  });

  it('non-admins cannot check anyone in (including themselves)', async () => {
    const token = await ops.readOwnBadge(ctx('stu1'), 'e1_stu1');
    await assertFails(ops.checkInWithBadge(ctx('stu1'), 'stu1', token, 'e1'));
    await assertFails(updateDoc(doc(ctx('stu1'), 'registrations/e1_stu1'), { status: 'Checked-in' }));
    await assertFails(setDoc(doc(ctx('stu1'), 'checkins/e1_stu1'), { registrationId: 'e1_stu1', by: 'stu1' }));
    await assertFails(setDoc(doc(ctx('stu1'), 'admins/stu1'), { self: true }));
  });

  it("students can read only their own badge and can't list badges", async () => {
    const theirs = await ops.readOwnBadge(ctx('stu2'), 'e1_stu2');
    await assertSucceeds(getDoc(doc(ctx('stu2'), 'badges', theirs)));
    await assertFails(getDoc(doc(ctx('stu1'), 'badges', theirs)));
    await assertFails(getDocs(collection(ctx('stu1'), 'badges')));
    await assertFails(getDoc(doc(ctx('stu1'), 'registrations/e1_stu2')));
    await assertFails(updateDoc(doc(ctx('stu2'), 'badges', theirs), { revoked: false }));
  });

  it('revoked badges are rejected; reissue issues a new working one', async () => {
    const old = await ops.readOwnBadge(ctx('stu1'), 'e1_stu1');
    await assertFails(ops.revokeBadge(ctx('stu2'), 'e1_stu1'));
    await ops.revokeBadge(adminDb(), 'e1_stu1');
    expect(await codeOf(ops.checkInWithBadge(adminDb(), 'adm1', old, 'e1'))).toBe('invalid-token');
    expect(await codeOf(ops.readOwnBadge(ctx('stu1'), 'e1_stu1'))).toBe('invalid-token');
    // revocation is one-way
    await assertFails(updateDoc(doc(adminDb(), 'badges', old), { revoked: false }));

    const fresh = await ops.regenerateBadge(adminDb(), 'e1_stu1');
    expect(fresh).not.toBe(old);
    expect(await ops.readOwnBadge(ctx('stu1'), 'e1_stu1')).toBe(fresh);
    await expect(ops.checkInWithBadge(adminDb(), 'adm1', fresh, 'e1')).resolves.toMatchObject({ alreadyCheckedIn: false });
    await assertFails(ops.regenerateBadge(ctx('stu1'), 'e1_stu1'));
  });

  it('Blaze-style custom-claim admins are still admins', async () => {
    const token = await ops.readOwnBadge(ctx('stu2'), 'e1_stu2');
    const claimAdmin = ctx('claimAdmin', { admin: true });
    await expect(ops.checkInWithBadge(claimAdmin, 'claimAdmin', token, 'e1')).resolves.toBeTruthy();
  });

  it('admin event delete cascades registrations, badges and check-ins', async () => {
    const token = await ops.readOwnBadge(ctx('stu1'), 'e1_stu1');
    await ops.checkInWithBadge(adminDb(), 'adm1', token, 'e1');
    await assertFails(deleteDoc(doc(ctx('stu1'), 'events/e1')));
    await assertFails(ops.deleteEventCascade(ctx('stu1'), 'e1'));
    await ops.deleteEventCascade(adminDb(), 'e1');
    const db = adminDb();
    expect((await getDocs(collection(db, 'registrations'))).size).toBe(0);
    expect((await getDocs(collection(db, 'badges'))).size).toBe(0);
    expect((await getDocs(collection(db, 'checkins'))).size).toBe(0);
  });
});

describe('spark: inline avatars', () => {
  const dataUrl = (chars: number) => 'data:image/jpeg;base64,' + 'A'.repeat(chars);

  it('owners may store a small image data URL', async () => {
    await assertSucceeds(updateDoc(doc(ctx('stu1'), 'users/stu1'), { avatarUrl: dataUrl(60_000) }));
  });

  it('rejects oversized, non-image or foreign avatars', async () => {
    await assertFails(updateDoc(doc(ctx('stu1'), 'users/stu1'), { avatarUrl: dataUrl(95_000) }));
    await assertFails(updateDoc(doc(ctx('stu1'), 'users/stu1'), { avatarUrl: 'data:text/html;base64,PHNjcmlwdD4=' }));
    await assertFails(updateDoc(doc(ctx('stu1'), 'users/stu1'), { avatarUrl: 'javascript:alert(1)' }));
    await assertFails(updateDoc(doc(ctx('stu2'), 'users/stu1'), { avatarUrl: dataUrl(100) }));
  });
});
