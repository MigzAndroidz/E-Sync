/**
 * End-to-end tests for the callable Functions against the Auth/Firestore/Functions emulators:
 *   npm run test:integration
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { deleteApp, FirebaseApp, initializeApp } from 'firebase/app';
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { connectFirestoreEmulator, doc, getDoc, getFirestore, setDoc, writeBatch } from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions, httpsCallable } from 'firebase/functions';
import { initializeApp as initAdmin, App as AdminApp, deleteApp as deleteAdminApp } from 'firebase-admin/app';
import { getAuth as adminAuth } from 'firebase-admin/auth';
import { getFirestore as adminDb } from 'firebase-admin/firestore';

const PROJECT = 'demo-esync';
const REGION = 'asia-southeast1';
const apps: FirebaseApp[] = [];
let admin: AdminApp;
let seq = 0;

interface Client {
  uid: string;
  app: FirebaseApp;
  call: <T = unknown>(name: string, data: Record<string, unknown>) => Promise<T>;
}

function makeApp(): FirebaseApp {
  const app = initializeApp({ projectId: PROJECT, apiKey: 'demo-key' }, `c${++seq}`);
  connectAuthEmulator(getAuth(app), 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(getFirestore(app), '127.0.0.1', 8080);
  connectFunctionsEmulator(getFunctions(app, REGION), '127.0.0.1', 5001);
  apps.push(app);
  return app;
}

function client(app: FirebaseApp, uid: string): Client {
  const fns = getFunctions(app, REGION);
  return {
    uid,
    app,
    call: async <T>(name: string, data: Record<string, unknown>) => (await httpsCallable(fns, name)(data)).data as T
  };
}

async function newStudent(sn: string): Promise<Client> {
  const app = makeApp();
  const email = `s${sn.replace('-', '')}-${Date.now()}@test.dev`;
  const { user } = await createUserWithEmailAndPassword(getAuth(app), email, 'student-pass-1');
  const db = getFirestore(app);
  const b = writeBatch(db);
  b.set(doc(db, 'studentNumbers', sn), { uid: user.uid, email });
  b.set(doc(db, 'users', user.uid), { firstName: 'Stu', lastName: sn, studentNumber: sn, email, role: 'student' });
  await b.commit();
  return client(app, user.uid);
}

async function newAdmin(): Promise<Client> {
  const app = makeApp();
  const email = `admin-${Date.now()}-${seq}@test.dev`;
  const { user } = await createUserWithEmailAndPassword(getAuth(app), email, 'admin-pass-123');
  await adminAuth(admin).setCustomUserClaims(user.uid, { admin: true });
  await signInWithEmailAndPassword(getAuth(app), email, 'admin-pass-123');
  await user.getIdToken(true);
  return client(app, user.uid);
}

async function newEvent(adminClient: Client, capacity: number): Promise<string> {
  const id = `evt_${Date.now()}_${++seq}`;
  await setDoc(doc(getFirestore(adminClient.app), 'events', id), {
    title: 'Integration Test',
    category: 'Test',
    date: '2026-12-12',
    time: '09:00 AM - 10:00 AM',
    venue: 'Lab',
    capacity,
    description: '',
    registeredCount: 0
  });
  return id;
}

const codeOf = (p: Promise<unknown>) =>
  p.then(
    () => 'ok',
    (e: { code?: string }) => e.code
  );

let adm: Client;
let snCounter = 1000;
const nextSn = () => `26-${++snCounter}`;

beforeAll(async () => {
  admin = initAdmin({ projectId: PROJECT }, 'admin');
  adm = await newAdmin();
});
afterAll(async () => {
  await Promise.all(apps.map((a) => deleteApp(a)));
  await deleteAdminApp(admin);
});

describe('registration callables', () => {
  it('registers, rejects duplicates, enforces capacity, and lets students cancel', async () => {
    const evt = await newEvent(adm, 1);
    const a = await newStudent(nextSn());
    const b = await newStudent(nextSn());

    await expect(a.call('registerForEvent', { eventId: evt })).resolves.toMatchObject({ id: `${evt}_${a.uid}` });
    expect(await codeOf(a.call('registerForEvent', { eventId: evt }))).toBe('functions/already-exists');
    expect(await codeOf(b.call('registerForEvent', { eventId: evt }))).toBe('functions/resource-exhausted');

    await a.call('cancelRegistration', { eventId: evt });
    expect((await adminDb(admin).doc(`events/${evt}`).get()).get('registeredCount')).toBe(0);
    await expect(b.call('registerForEvent', { eventId: evt })).resolves.toBeTruthy();
  });

  it('never over-books under concurrent registrations', async () => {
    const evt = await newEvent(adm, 3);
    const students = await Promise.all(Array.from({ length: 6 }, () => newStudent(nextSn())));
    const results = await Promise.all(students.map((s) => codeOf(s.call('registerForEvent', { eventId: evt }))));
    expect(results.filter((r) => r === 'ok')).toHaveLength(3);
    expect(results.filter((r) => r === 'functions/resource-exhausted')).toHaveLength(3);
    expect((await adminDb(admin).doc(`events/${evt}`).get()).get('registeredCount')).toBe(3);
  });

  it('admin-only callables reject students', async () => {
    const s = await newStudent(nextSn());
    expect(await codeOf(s.call('adminSetStatus', { registrationId: 'x', status: 'Checked-in' }))).toBe('functions/permission-denied');
    expect(await codeOf(s.call('checkIn', { token: 'a.b', eventId: 'x' }))).toBe('functions/permission-denied');
    expect(await codeOf(s.call('setAdminRole', { email: 'x@y.z', admin: true }))).toBe('functions/permission-denied');
  });
});

describe('signed badge check-in', () => {
  it('only the owner can mint a badge; check-in is event-bound, tamper-proof and idempotent', async () => {
    const evt = await newEvent(adm, 10);
    const other = await newEvent(adm, 10);
    const s = await newStudent(nextSn());
    const intruder = await newStudent(nextSn());
    const reg = await s.call<{ id: string }>('registerForEvent', { eventId: evt });

    expect(await codeOf(intruder.call('issueBadge', { registrationId: reg.id }))).toBe('functions/not-found');
    const { token, expiresAt } = await s.call<{ token: string; expiresAt: number }>('issueBadge', { registrationId: reg.id });
    expect(expiresAt).toBeGreaterThan(Date.now());

    expect(await codeOf(adm.call('checkIn', { token, eventId: other }))).toBe('functions/failed-precondition');
    const [body, sig] = token.split('.');
    const forged = Buffer.from(
      JSON.stringify({ ...JSON.parse(Buffer.from(body, 'base64url').toString()), u: intruder.uid })
    ).toString('base64url');
    expect(await codeOf(adm.call('checkIn', { token: `${forged}.${sig}`, eventId: evt }))).toBe('functions/invalid-argument');

    const first = await adm.call<{ alreadyCheckedIn: boolean; registration: { status: string } }>('checkIn', { token, eventId: evt });
    expect(first).toMatchObject({ alreadyCheckedIn: false, registration: { status: 'Checked-in' } });
    const again = await adm.call<{ alreadyCheckedIn: boolean }>('checkIn', { token, eventId: evt });
    expect(again.alreadyCheckedIn).toBe(true);

    const audit = await adminDb(admin).doc(`checkins/${reg.id}`).get();
    expect(audit.get('by')).toBe(adm.uid);
    expect(await codeOf(s.call('cancelRegistration', { eventId: evt }))).toBe('functions/failed-precondition');
  });

  it('ignores implausibly old client scan times (offline grace window)', async () => {
    const evt = await newEvent(adm, 10);
    const s = await newStudent(nextSn());
    const reg = await s.call<{ id: string }>('registerForEvent', { eventId: evt });
    const { token } = await s.call<{ token: string }>('issueBadge', { registrationId: reg.id });

    // A scan claimed 13 h ago is outside the 12 h grace window, so server time is used (token still fresh).
    await expect(adm.call('checkIn', { token, eventId: evt, scannedAt: Date.now() - 13 * 3600_000 })).resolves.toBeTruthy();
  });

  it('admin manual add/check-in/remove keeps the counter in sync', async () => {
    const evt = await newEvent(adm, 2);
    const sn = nextSn();
    await newStudent(sn);
    const reg = await adm.call<{ id: string }>('adminAddRegistration', { studentNumber: sn, eventId: evt });
    await adm.call('adminSetStatus', { registrationId: reg.id, status: 'Checked-in' });
    expect((await adminDb(admin).doc(`registrations/${reg.id}`).get()).get('status')).toBe('Checked-in');
    await adm.call('adminRemoveRegistration', { registrationId: reg.id });
    expect((await adminDb(admin).doc(`events/${evt}`).get()).get('registeredCount')).toBe(0);
    expect(await codeOf(adm.call('adminAddRegistration', { studentNumber: '99-9999', eventId: evt }))).toBe('functions/not-found');
  });

  it('deleting an event cascades its registrations', async () => {
    const evt = await newEvent(adm, 5);
    const s = await newStudent(nextSn());
    const reg = await s.call<{ id: string }>('registerForEvent', { eventId: evt });
    await adminDb(admin).doc(`events/${evt}`).delete();
    for (let i = 0; i < 40; i++) {
      if (!(await adminDb(admin).doc(`registrations/${reg.id}`).get()).exists) break;
      await new Promise((r) => setTimeout(r, 250));
    }
    expect((await getDoc(doc(getFirestore(adm.app), 'registrations', reg.id))).exists()).toBe(false);
  });
});
