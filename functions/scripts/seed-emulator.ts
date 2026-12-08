/**
 * DEV ONLY: seeds the local Firebase emulators with the 15 ITlympics events and demo accounts.
 * Refuses to run unless the emulator hosts are set, so it can never touch production.
 *
 *   npm run emulators            # from the repo root, in another terminal
 *   cd functions && npm run seed:emulator
 */
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { OFFICIAL_ITLYMPICS_EVENTS } from '../../src/app/core/data/seed/itlympics-events';

process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8080';
process.env.FIREBASE_AUTH_EMULATOR_HOST ??= '127.0.0.1:9099';
const projectId = process.env.GCLOUD_PROJECT ?? 'demo-esync';

if (!projectId.startsWith('demo-')) {
  console.error(`Refusing to seed non-demo project "${projectId}". This script is for emulators only.`);
  process.exit(1);
}

const DEMO_ACCOUNTS = [
  { email: 'admin@demo.local', password: 'demo-admin-pass', firstName: 'Demo', lastName: 'Admin', admin: true },
  {
    email: 'student@demo.local',
    password: 'demo-student-pass',
    firstName: 'Juan',
    lastName: 'Dela Cruz',
    studentNumber: '20-1234',
    admin: false
  }
];

async function main() {
  initializeApp({ projectId });
  const db = getFirestore();
  const auth = getAuth();

  const batch = db.batch();
  for (const evt of OFFICIAL_ITLYMPICS_EVENTS) {
    const { id, ...data } = evt;
    batch.set(db.collection('events').doc(id), { ...data, registeredCount: 0 }, { merge: true });
  }
  await batch.commit();
  console.log(`Seeded ${OFFICIAL_ITLYMPICS_EVENTS.length} events.`);

  for (const acc of DEMO_ACCOUNTS) {
    const existing = await auth.getUserByEmail(acc.email).catch(() => null);
    const user =
      existing ??
      (await auth.createUser({ email: acc.email, password: acc.password, displayName: acc.firstName }));
    await auth.setCustomUserClaims(user.uid, { admin: acc.admin });
    // Spark-mode admin marker (rules accept either the claim or this doc).
    if (acc.admin) await db.collection('admins').doc(user.uid).set({ email: acc.email, createdAt: new Date().toISOString() });
    await db.collection('users').doc(user.uid).set({
      firstName: acc.firstName,
      lastName: acc.lastName,
      email: acc.email,
      studentNumber: acc.studentNumber ?? null,
      role: acc.admin ? 'admin' : 'student',
      createdAt: new Date().toISOString()
    });
    if (acc.studentNumber) {
      await db.collection('studentNumbers').doc(acc.studentNumber).set({ uid: user.uid, email: acc.email });
    }
    console.log(`Demo account: ${acc.email} / ${acc.password}${acc.admin ? ' (admin)' : ''}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
