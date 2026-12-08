import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, query, where, writeBatch } from 'firebase/firestore';

let env: RulesTestEnvironment;

const event = {
  title: 'Web Design',
  category: 'Design',
  date: '2026-12-12',
  time: '09:00 AM - 12:00 PM',
  venue: 'Lab 1',
  capacity: 2,
  description: '',
  registeredCount: 0
};

const student = (uid = 'stu1', email = 'stu1@test.dev') => env.authenticatedContext(uid, { email }).firestore();
const admin = () => env.authenticatedContext('adm1', { email: 'adm1@test.dev', admin: true }).firestore();
const anon = () => env.unauthenticatedContext().firestore();

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-esync-rules',
    firestore: { rules: readFileSync(resolve(__dirname, '../../../firestore.rules'), 'utf8') }
  });
});
afterAll(() => env?.cleanup());

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'events/e1'), { ...event, registeredCount: 1 });
    await setDoc(doc(db, 'users/stu1'), { firstName: 'S', lastName: 'One', studentNumber: '20-0001', email: 'stu1@test.dev', role: 'student' });
    await setDoc(doc(db, 'studentNumbers/20-0001'), { uid: 'stu1', email: 'stu1@test.dev' });
    await setDoc(doc(db, 'registrations/e1_stu1'), { uid: 'stu1', eventId: 'e1', status: 'Registered' });
    await setDoc(doc(db, 'registrations/e1_stu2'), { uid: 'stu2', eventId: 'e1', status: 'Registered' });
  });
});

describe('users + studentNumbers', () => {
  it('self sign-up must be a student and claim the student number atomically', async () => {
    const db = student('stu3', 'stu3@test.dev');
    const ok = writeBatch(db);
    ok.set(doc(db, 'studentNumbers/20-0003'), { uid: 'stu3', email: 'stu3@test.dev' });
    ok.set(doc(db, 'users/stu3'), { firstName: 'S', lastName: 'Three', studentNumber: '20-0003', email: 'stu3@test.dev', role: 'student' });
    await assertSucceeds(ok.commit());
  });

  it('cannot self-register as admin', async () => {
    const db = student('stu4', 'stu4@test.dev');
    const b = writeBatch(db);
    b.set(doc(db, 'studentNumbers/20-0004'), { uid: 'stu4', email: 'stu4@test.dev' });
    b.set(doc(db, 'users/stu4'), { firstName: 'S', lastName: 'Four', studentNumber: '20-0004', email: 'stu4@test.dev', role: 'admin' });
    await assertFails(b.commit());
  });

  it('cannot take an existing student number or create a profile without claiming one', async () => {
    const db = student('stu5', 'stu5@test.dev');
    await assertFails(setDoc(doc(db, 'studentNumbers/20-0001'), { uid: 'stu5', email: 'stu5@test.dev' }));
    await assertFails(
      setDoc(doc(db, 'users/stu5'), { firstName: 'S', lastName: 'Five', studentNumber: '20-0005', email: 'stu5@test.dev', role: 'student' })
    );
  });

  it('owners may change only their avatar; never their role', async () => {
    const db = student();
    await assertSucceeds(updateDoc(doc(db, 'users/stu1'), { avatarUrl: 'https://example.com/a.jpg' }));
    await assertFails(updateDoc(doc(db, 'users/stu1'), { role: 'admin' }));
    await assertFails(updateDoc(doc(db, 'users/stu1'), { studentNumber: '20-9999' }));
  });

  it('profiles are private to the owner and admins', async () => {
    await assertSucceeds(getDoc(doc(student(), 'users/stu1')));
    await assertSucceeds(getDoc(doc(admin(), 'users/stu1')));
    await assertFails(getDoc(doc(student('stu2', 'stu2@test.dev'), 'users/stu1')));
  });

  it('student-number lookup allows get but not enumeration', async () => {
    await assertSucceeds(getDoc(doc(anon(), 'studentNumbers/20-0001')));
    await assertFails(getDocs(collection(anon(), 'studentNumbers')));
    await assertSucceeds(getDocs(collection(admin(), 'studentNumbers')));
  });
});

describe('events', () => {
  it('signed-in users read; anonymous users cannot', async () => {
    await assertSucceeds(getDoc(doc(student(), 'events/e1')));
    await assertFails(getDoc(doc(anon(), 'events/e1')));
  });

  it('only admins write, with validation', async () => {
    await assertFails(setDoc(doc(student(), 'events/e2'), event));
    await assertSucceeds(setDoc(doc(admin(), 'events/e2'), event));
    await assertFails(setDoc(doc(admin(), 'events/e3'), { ...event, capacity: 0 }));
    await assertFails(setDoc(doc(admin(), 'events/e4'), { ...event, registeredCount: 5 }));
    await assertFails(setDoc(doc(admin(), 'events/e5'), { ...event, extra: true }));
  });

  it('admins cannot tamper with registeredCount or shrink capacity below it', async () => {
    await assertFails(updateDoc(doc(admin(), 'events/e1'), { registeredCount: 0 }));
    await assertFails(updateDoc(doc(admin(), 'events/e1'), { capacity: 0 }));
    await assertSucceeds(updateDoc(doc(admin(), 'events/e1'), { capacity: 1, title: 'Web Design 2' }));
    await assertSucceeds(deleteDoc(doc(admin(), 'events/e1')));
  });
});

describe('registrations + checkins', () => {
  it('students read only their own registrations', async () => {
    await assertSucceeds(getDoc(doc(student(), 'registrations/e1_stu1')));
    await assertFails(getDoc(doc(student(), 'registrations/e1_stu2')));
    await assertSucceeds(getDocs(query(collection(student(), 'registrations'), where('uid', '==', 'stu1'))));
    await assertFails(getDocs(collection(student(), 'registrations')));
    await assertSucceeds(getDocs(collection(admin(), 'registrations')));
  });

  it('nobody writes registrations or check-ins from the client (Functions only)', async () => {
    await assertFails(setDoc(doc(student(), 'registrations/e1_stu1'), { uid: 'stu1', eventId: 'e1', status: 'Checked-in' }));
    await assertFails(updateDoc(doc(student(), 'registrations/e1_stu1'), { status: 'Checked-in' }));
    await assertFails(updateDoc(doc(admin(), 'registrations/e1_stu1'), { status: 'Checked-in' }));
    await assertFails(setDoc(doc(admin(), 'checkins/e1_stu1'), { at: 1 }));
    await assertFails(getDoc(doc(student(), 'checkins/e1_stu1')));
  });

  it('denies unknown collections', async () => {
    await assertFails(setDoc(doc(admin(), 'secrets/x'), { a: 1 }));
  });
});
