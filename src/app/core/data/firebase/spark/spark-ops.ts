/**
 * Spark-plan (no Cloud Functions) data operations, written against the modular Firestore SDK
 * only (no Angular) so the emulator tests can exercise exactly the code the app runs.
 *
 * Every write here is also validated by firestore.rules: registrations are created/deleted
 * together with a ±1 change of `events/{id}.registeredCount` (capacity-checked), badges are
 * random 256-bit tokens in `badges/{token}`, and only admins (`admins/{uid}` doc or the
 * `admin` custom claim) can check people in.
 */
import {
  collection,
  doc,
  DocumentData,
  DocumentReference,
  Firestore,
  getDoc,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  where,
  writeBatch
} from 'firebase/firestore';
import { AppError } from '../../app-error';
import { Registration, RegistrationStatus, registrationId } from '../../../models';

/** Badge tokens: 32 random bytes, base64url (43 chars, 256 bits). Mirrors firestore.rules. */
export const BADGE_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export function newBadgeToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export interface StudentRef {
  uid: string;
  studentName: string;
  studentNumber: string;
}

export interface SparkCheckInResult {
  registration: Registration;
  alreadyCheckedIn: boolean;
}

const eventRef = (db: Firestore, id: string) => doc(db, 'events', id);
const regRef = (db: Firestore, id: string) => doc(db, 'registrations', id);
const badgeRef = (db: Firestore, token: string) => doc(db, 'badges', token);
const checkinRef = (db: Firestore, id: string) => doc(db, 'checkins', id);

function requireOnline(): void {
  // Transactions need the server; fail fast so the UI (or the offline scan queue) can react.
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new AppError('offline', 'You are offline. Please try again when connected.');
  }
}

function toIso(v: unknown): string | undefined {
  if (v instanceof Timestamp) return v.toDate().toISOString();
  if (v instanceof Date) return v.toISOString();
  if (typeof v === 'string') return v;
  return undefined;
}

export function toRegistrationModel(id: string, x: DocumentData): Registration {
  return {
    id,
    uid: x['uid'],
    eventId: x['eventId'],
    studentName: x['studentName'] ?? '',
    studentNumber: x['studentNumber'] ?? undefined,
    avatarUrl: x['avatarUrl'] ?? undefined,
    status: x['status'],
    registeredAt: toIso(x['registeredAt']) ?? new Date().toISOString(),
    checkedInAt: toIso(x['checkedInAt'])
  };
}

/** Looks up a student's public registration details (used for self and admin registration). */
export async function loadStudent(db: Firestore, uid: string): Promise<StudentRef> {
  const snap = await getDoc(doc(db, 'users', uid));
  const u = snap.data();
  if (!u || typeof u['studentNumber'] !== 'string') {
    throw new AppError('not-found', 'Only student accounts can register for events.');
  }
  return {
    uid,
    studentName: `${u['firstName'] ?? ''} ${u['lastName'] ?? ''}`.trim(),
    studentNumber: u['studentNumber']
  };
}

/** Registers `student` for `eventId`: registration + badge + counter(+1) in one transaction. */
export async function registerStudent(
  db: Firestore,
  student: StudentRef,
  eventId: string,
  initialStatus: RegistrationStatus = 'Pending'
): Promise<Registration> {
  requireOnline();
  const id = registrationId(eventId, student.uid);
  return runTransaction(db, async (tx) => {
    const evSnap = await tx.get(eventRef(db, eventId));
    const regSnap = await tx.get(regRef(db, id));
    if (!evSnap.exists()) throw new AppError('not-found', 'Event no longer exists.');
    const ev = evSnap.data();
    if (regSnap.exists()) throw new AppError('already-registered', `Already registered for ${ev['title']}.`);
    const count = Number(ev['registeredCount'] ?? 0);
    if (count >= Number(ev['capacity'])) {
      throw new AppError('event-full', `${ev['title']} has reached maximum capacity.`);
    }
    const token = newBadgeToken();
    tx.set(regRef(db, id), {
      uid: student.uid,
      eventId,
      studentName: student.studentName,
      studentNumber: student.studentNumber,
      status: initialStatus,
      registeredAt: serverTimestamp(),
      checkedInAt: null,
      badge: token
    });
    tx.set(badgeRef(db, token), {
      regId: id,
      eventId,
      uid: student.uid,
      revoked: false,
      createdAt: serverTimestamp()
    });
    tx.update(eventRef(db, eventId), { registeredCount: count + 1, lastRegChange: id });
    return {
      id,
      uid: student.uid,
      eventId,
      studentName: student.studentName,
      studentNumber: student.studentNumber,
      status: initialStatus,
      registeredAt: new Date().toISOString()
    };
  });
}

/**
 * Deletes a registration (+ its badge) and decrements the counter.
 * Students may only cancel their own, and not after check-in; admins may remove any.
 */
export async function removeRegistration(
  db: Firestore,
  id: string,
  opts: { asAdmin: boolean; callerUid: string }
): Promise<void> {
  requireOnline();
  await runTransaction(db, async (tx) => {
    const regSnap = await tx.get(regRef(db, id));
    const reg = regSnap.data();
    if (!reg || (!opts.asAdmin && reg['uid'] !== opts.callerUid)) {
      throw new AppError('not-found', 'Registration not found.');
    }
    if (!opts.asAdmin && reg['status'] === 'Checked-in') {
      throw new AppError('locked', 'You are already checked in; this registration can no longer be cancelled.');
    }
    const evSnap = await tx.get(eventRef(db, reg['eventId']));
    tx.delete(regSnap.ref);
    if (typeof reg['badge'] === 'string') tx.delete(badgeRef(db, reg['badge']));
    if (evSnap.exists()) {
      const count = Number(evSnap.data()['registeredCount'] ?? 0);
      tx.update(evSnap.ref, { registeredCount: Math.max(0, count - 1), lastRegChange: id });
    }
    if (opts.asAdmin && reg['status'] === 'Checked-in') tx.delete(checkinRef(db, id));
  });
}

/** Returns the static badge token for one of the caller's confirmed registrations. */
export async function readOwnBadge(db: Firestore, id: string): Promise<string> {
  const reg = (await getDoc(regRef(db, id))).data();
  if (reg?.['status'] === 'Pending') {
    throw new AppError(
      'permission-denied',
      'Your QR Participant Pass is locked until an admin confirms your registration.'
    );
  }
  const token = reg?.['badge'];
  if (typeof token !== 'string') {
    throw new AppError('not-found', 'No pass found for this registration. Ask an organizer to reissue it.');
  }
  const badge = (await getDoc(badgeRef(db, token))).data();
  if (!badge || badge['revoked'] === true) {
    throw new AppError('invalid-token', 'This pass was revoked. Ask an organizer to reissue it.');
  }
  return token;
}

/** Admin: verifies a scanned badge for `eventId` and checks the holder in (idempotent). */
export async function checkInWithBadge(
  db: Firestore,
  adminUid: string,
  token: string,
  eventId: string,
  scannedAt?: number
): Promise<SparkCheckInResult> {
  if (typeof token !== 'string' || !BADGE_TOKEN_PATTERN.test(token)) {
    throw new AppError('invalid-token', 'This QR code is not a valid E-Sync badge.');
  }
  requireOnline();
  return runTransaction(db, async (tx) => {
    const badgeSnap = await tx.get(badgeRef(db, token));
    const badge = badgeSnap.data();
    if (!badge) throw new AppError('invalid-token', 'This QR code is not a valid E-Sync badge.');
    if (badge['revoked'] === true) {
      throw new AppError('invalid-token', 'This badge was revoked. Ask the student to show their current pass.');
    }
    if (badge['eventId'] !== eventId) throw new AppError('wrong-event', 'This badge is for a different event.');
    const regSnap = await tx.get(regRef(db, badge['regId']));
    const reg = regSnap.data();
    if (!reg || reg['badge'] !== token) {
      throw new AppError('invalid-token', 'This badge is no longer valid for its registration.');
    }
    if (reg['status'] === 'Pending') {
      throw new AppError(
        'locked',
        'This registration is still pending admin confirmation. Approve it in Rosters first.'
      );
    }
    if (reg['status'] === 'Checked-in') {
      return { registration: toRegistrationModel(regSnap.id, reg), alreadyCheckedIn: true };
    }
    tx.update(regSnap.ref, { status: 'Checked-in', checkedInAt: serverTimestamp(), checkedInBy: adminUid });
    tx.set(checkinRef(db, regSnap.id), {
      registrationId: regSnap.id,
      eventId,
      uid: reg['uid'],
      by: adminUid,
      method: 'qr',
      at: serverTimestamp(),
      scannedAt: typeof scannedAt === 'number' ? scannedAt : null
    });
    return {
      registration: toRegistrationModel(regSnap.id, { ...reg, status: 'Checked-in', checkedInAt: new Date() }),
      alreadyCheckedIn: false
    };
  });
}

/** Admin: manual check-in / revert (logged in `checkins`). */
export async function setRegistrationStatus(
  db: Firestore,
  adminUid: string,
  id: string,
  status: RegistrationStatus
): Promise<void> {
  requireOnline();
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(regRef(db, id));
    const reg = snap.data();
    if (!reg) throw new AppError('not-found', 'Registration not found.');
    if (reg['status'] === status) return;
    if (status === 'Checked-in') {
      tx.update(snap.ref, { status, checkedInAt: serverTimestamp(), checkedInBy: adminUid });
      tx.set(checkinRef(db, id), {
        registrationId: id,
        eventId: reg['eventId'],
        uid: reg['uid'],
        by: adminUid,
        method: 'manual',
        at: serverTimestamp(),
        scannedAt: null
      });
    } else {
      tx.update(snap.ref, { status, checkedInAt: null, checkedInBy: null });
      tx.delete(checkinRef(db, id));
    }
  });
}

/** Admin: revokes the current badge (the student needs a reissued one to check in). */
export async function revokeBadge(db: Firestore, id: string): Promise<void> {
  requireOnline();
  await runTransaction(db, async (tx) => {
    const reg = (await tx.get(regRef(db, id))).data();
    if (!reg || typeof reg['badge'] !== 'string') throw new AppError('not-found', 'Registration not found.');
    tx.update(badgeRef(db, reg['badge']), { revoked: true });
  });
}

/** Admin: issues a fresh badge token and revokes the previous one. */
export async function regenerateBadge(db: Firestore, id: string): Promise<string> {
  requireOnline();
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(regRef(db, id));
    const reg = snap.data();
    if (!reg) throw new AppError('not-found', 'Registration not found.');
    const old = typeof reg['badge'] === 'string' ? await tx.get(badgeRef(db, reg['badge'])) : null;
    const token = newBadgeToken();
    tx.set(badgeRef(db, token), {
      regId: id,
      eventId: reg['eventId'],
      uid: reg['uid'],
      revoked: false,
      createdAt: serverTimestamp()
    });
    tx.update(snap.ref, { badge: token });
    if (old?.exists() && old.data()['revoked'] !== true) tx.update(old.ref, { revoked: true });
    return token;
  });
}

/**
 * Admin: deletes an event and everything that hangs off it (registrations, badges, check-ins)
 * in batches of ≤ 500 writes. The event goes in the first batch so rules let the remaining
 * registration deletes through without a counter update.
 */
export async function deleteEventCascade(db: Firestore, eventId: string): Promise<void> {
  requireOnline();
  const byEvent = (c: string) => getDocs(query(collection(db, c), where('eventId', '==', eventId)));
  const [regs, badges, checkins] = await Promise.all([byEvent('registrations'), byEvent('badges'), byEvent('checkins')]);
  const refs: DocumentReference[] = [
    eventRef(db, eventId),
    ...regs.docs.map((d) => d.ref),
    ...badges.docs.map((d) => d.ref),
    ...checkins.docs.map((d) => d.ref)
  ];
  for (let i = 0; i < refs.length; i += 450) {
    const batch = writeBatch(db);
    for (const ref of refs.slice(i, i + 450)) batch.delete(ref);
    await batch.commit();
  }
}

/** Resolves a student number to an existing student account (admin manual registration). */
export async function studentByNumber(db: Firestore, studentNumber: string): Promise<StudentRef> {
  const sn = await getDoc(doc(db, 'studentNumbers', studentNumber));
  const uid = sn.data()?.['uid'];
  if (typeof uid !== 'string') throw new AppError('not-found', `No student account with number ${studentNumber}.`);
  return loadStudent(db, uid);
}

/** Admin: avatar for the scanner's identity check (not denormalised into registrations on Spark). */
export async function loadAvatar(db: Firestore, uid: string): Promise<string | undefined> {
  const u = (await getDoc(doc(db, 'users', uid)).catch(() => null))?.data();
  return typeof u?.['avatarUrl'] === 'string' ? u['avatarUrl'] : undefined;
}

/** True when the signed-in user has an `admins/{uid}` document (Spark admin role). */
export async function hasAdminDoc(db: Firestore, uid: string): Promise<boolean> {
  try {
    return (await getDoc(doc(db, 'admins', uid))).exists();
  } catch {
    return false;
  }
}
