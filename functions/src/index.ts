import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore, Transaction } from 'firebase-admin/firestore';
import { setGlobalOptions } from 'firebase-functions/v2';
import { CallableRequest, HttpsError, onCall } from 'firebase-functions/v2/https';
import { onDocumentDeleted, onDocumentUpdated } from 'firebase-functions/v2/firestore';
import { defineSecret } from 'firebase-functions/params';
import { issueBadgeToken, verifyBadgeToken } from './badge-token.js';
import {
  checkCanCancel,
  checkCanRegister,
  EventDoc,
  isNonEmptyString,
  RegistrationDoc,
  registrationId,
  RuleViolation,
  STUDENT_NUMBER_PATTERN
} from './registration-rules.js';

initializeApp();
const db = getFirestore();

/** Region closest to the Philippines. Keep in sync with environment.firebaseFunctionsRegion. */
setGlobalOptions({ region: 'asia-southeast1', maxInstances: 10 });

/** HMAC key for badge tokens: `firebase functions:secrets:set BADGE_SIGNING_SECRET`. */
const BADGE_SIGNING_SECRET = defineSecret('BADGE_SIGNING_SECRET');

const callOpts = {
  // Set ENFORCE_APP_CHECK=true in functions/.env once App Check is configured for the app.
  enforceAppCheck: process.env.ENFORCE_APP_CHECK === 'true'
};

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------

function requireAuth(req: CallableRequest): string {
  if (!req.auth) throw new HttpsError('unauthenticated', 'Please sign in again.');
  return req.auth.uid;
}

function requireAdmin(req: CallableRequest): string {
  const uid = requireAuth(req);
  if (req.auth?.token['admin'] !== true) {
    throw new HttpsError('permission-denied', 'Administrator access required.');
  }
  return uid;
}

function fail(v: RuleViolation): never {
  throw new HttpsError(v.code, v.message);
}

function str(data: unknown, key: string, max = 200): string {
  const v = (data as Record<string, unknown> | null)?.[key];
  if (!isNonEmptyString(v, max)) throw new HttpsError('invalid-argument', `Missing or invalid "${key}".`);
  return v.trim();
}

const eventRef = (id: string) => db.collection('events').doc(id);
const regRef = (id: string) => db.collection('registrations').doc(id);
const userRef = (uid: string) => db.collection('users').doc(uid);

async function createRegistrationTx(
  tx: Transaction,
  uid: string,
  eventId: string,
  initialStatus: 'Pending' | 'Registered' = 'Pending'
) {
  const ref = regRef(registrationId(eventId, uid));
  const [evtSnap, regSnap, userSnap] = await Promise.all([
    tx.get(eventRef(eventId)),
    tx.get(ref),
    tx.get(userRef(uid))
  ]);
  const violation = checkCanRegister(
    evtSnap.exists ? (evtSnap.data() as EventDoc) : undefined,
    regSnap.exists ? (regSnap.data() as RegistrationDoc) : undefined
  );
  if (violation) fail(violation);
  if (!userSnap.exists) throw new HttpsError('failed-precondition', 'Student profile not found.');
  const user = userSnap.data()!;
  const registration = {
    uid,
    eventId,
    studentName: `${user['firstName'] ?? ''} ${user['lastName'] ?? ''}`.trim(),
    studentNumber: user['studentNumber'] ?? null,
    avatarUrl: user['avatarUrl'] ?? null,
    status: initialStatus,
    registeredAt: FieldValue.serverTimestamp(),
    checkedInAt: null
  };
  tx.create(ref, registration);
  tx.update(eventRef(eventId), { registeredCount: FieldValue.increment(1) });
  return { id: ref.id, ...registration, registeredAt: new Date().toISOString() };
}

async function deleteRegistrationTx(tx: Transaction, id: string, opts: { allowCheckedIn: boolean; ownerUid?: string }) {
  const ref = regRef(id);
  const snap = await tx.get(ref);
  const reg = snap.exists ? (snap.data() as RegistrationDoc) : undefined;
  if (opts.ownerUid && reg && reg.uid !== opts.ownerUid) fail({ code: 'not-found', message: 'Registration not found.' });
  if (opts.allowCheckedIn) {
    if (!reg) fail({ code: 'not-found', message: 'Registration not found.' });
  } else {
    const v = checkCanCancel(reg);
    if (v) fail(v);
  }
  const evtSnap = await tx.get(eventRef(reg!.eventId));
  tx.delete(ref);
  if (evtSnap.exists) tx.update(evtSnap.ref, { registeredCount: FieldValue.increment(-1) });
}

// ---------------------------------------------------------------------------
// student callables
// ---------------------------------------------------------------------------

/** Registers the caller for an event. Capacity + duplicates enforced in a transaction. */
export const registerForEvent = onCall(callOpts, async (req) => {
  const uid = requireAuth(req);
  const eventId = str(req.data, 'eventId');
  return db.runTransaction((tx) => createRegistrationTx(tx, uid, eventId, 'Pending'));
});

/** Cancels the caller's own registration (not allowed after check-in). */
export const cancelRegistration = onCall(callOpts, async (req) => {
  const uid = requireAuth(req);
  const eventId = str(req.data, 'eventId');
  await db.runTransaction((tx) =>
    deleteRegistrationTx(tx, registrationId(eventId, uid), { allowCheckedIn: false, ownerUid: uid })
  );
  return { ok: true };
});

/** Issues a short-lived HMAC-signed badge token for one of the caller's registrations. */
export const issueBadge = onCall({ ...callOpts, secrets: [BADGE_SIGNING_SECRET] }, async (req) => {
  const uid = requireAuth(req);
  const id = str(req.data, 'registrationId', 300);
  const snap = await regRef(id).get();
  const reg = snap.data() as RegistrationDoc | undefined;
  if (!reg || reg.uid !== uid) throw new HttpsError('not-found', 'Registration not found.');
  if (reg.status === 'Pending') {
    throw new HttpsError('permission-denied', 'Registration is still pending admin confirmation.');
  }
  return issueBadgeToken({ registrationId: id, eventId: reg.eventId, uid }, BADGE_SIGNING_SECRET.value());
});

// ---------------------------------------------------------------------------
// admin callables
// ---------------------------------------------------------------------------

/**
 * Verifies a scanned badge and checks the holder in for `eventId` only.
 * Idempotent: scanning twice returns alreadyCheckedIn=true.
 */
export const checkIn = onCall({ ...callOpts, secrets: [BADGE_SIGNING_SECRET] }, async (req) => {
  const adminUid = requireAdmin(req);
  const token = str(req.data, 'token', 2048);
  const eventId = str(req.data, 'eventId');
  const scannedAt = typeof req.data?.scannedAt === 'number' ? req.data.scannedAt : undefined;

  const result = verifyBadgeToken(token, BADGE_SIGNING_SECRET.value(), eventId, Date.now(), scannedAt);
  if (!result.ok) {
    const messages: Record<typeof result.reason, [string, string]> = {
      malformed: ['invalid-argument', 'This QR code is not a valid E-Sync badge.'],
      'bad-signature': ['invalid-argument', 'This QR code is not a valid E-Sync badge.'],
      expired: ['deadline-exceeded', 'This badge QR has expired. Ask the student to refresh their pass.'],
      'wrong-event': ['failed-precondition', 'This badge is for a different event.']
    };
    const [code, message] = messages[result.reason];
    throw new HttpsError(code as 'invalid-argument', message, { reason: result.reason });
  }
  const { r: regId, u: uid } = result.payload;

  return db.runTransaction(async (tx) => {
    const ref = regRef(regId);
    const snap = await tx.get(ref);
    const reg = snap.data() as (RegistrationDoc & Record<string, unknown>) | undefined;
    if (!reg || reg.uid !== uid || reg.eventId !== eventId) {
      throw new HttpsError('not-found', 'Registration no longer exists.');
    }
    if (reg.status === 'Pending') {
      throw new HttpsError('failed-precondition', 'Registration is still pending admin confirmation.');
    }
    if (reg.status === 'Checked-in') {
      return { registration: serialize(regId, reg), alreadyCheckedIn: true };
    }
    const checkedInAt = new Date();
    tx.update(ref, { status: 'Checked-in', checkedInAt, checkedInBy: adminUid });
    tx.set(db.collection('checkins').doc(regId), {
      registrationId: regId,
      eventId,
      uid,
      by: adminUid,
      method: 'qr',
      at: FieldValue.serverTimestamp(),
      scannedAt: scannedAt ?? null
    });
    return {
      registration: serialize(regId, { ...reg, status: 'Checked-in', checkedInAt }),
      alreadyCheckedIn: false
    };
  });
});

/** Admin manual registration by student number (same capacity rules). */
export const adminAddRegistration = onCall(callOpts, async (req) => {
  requireAdmin(req);
  const studentNumber = str(req.data, 'studentNumber', 20);
  const eventId = str(req.data, 'eventId');
  if (!STUDENT_NUMBER_PATTERN.test(studentNumber)) {
    throw new HttpsError('invalid-argument', 'Student number must look like 20-1234.');
  }
  const sn = await db.collection('studentNumbers').doc(studentNumber).get();
  const uid = sn.data()?.['uid'] as string | undefined;
  if (!uid) throw new HttpsError('not-found', `No student account with number ${studentNumber}.`);
  return db.runTransaction((tx) => createRegistrationTx(tx, uid, eventId, 'Registered'));
});

export const adminRemoveRegistration = onCall(callOpts, async (req) => {
  requireAdmin(req);
  const id = str(req.data, 'registrationId', 300);
  await db.runTransaction((tx) => deleteRegistrationTx(tx, id, { allowCheckedIn: true }));
  return { ok: true };
});

/** Manual check-in / revert (logged in `checkins`). */
export const adminSetStatus = onCall(callOpts, async (req) => {
  const adminUid = requireAdmin(req);
  const id = str(req.data, 'registrationId', 300);
  const status = req.data?.status;
  if (status !== 'Pending' && status !== 'Registered' && status !== 'Checked-in') {
    throw new HttpsError('invalid-argument', 'Invalid status.');
  }
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(regRef(id));
    if (!snap.exists) throw new HttpsError('not-found', 'Registration not found.');
    const reg = snap.data() as RegistrationDoc;
    if (status === 'Checked-in') {
      tx.update(snap.ref, { status, checkedInAt: new Date(), checkedInBy: adminUid });
      tx.set(db.collection('checkins').doc(id), {
        registrationId: id,
        eventId: reg.eventId,
        uid: reg.uid,
        by: adminUid,
        method: 'manual',
        at: FieldValue.serverTimestamp(),
        scannedAt: null
      });
    } else {
      tx.update(snap.ref, { status, checkedInAt: null, checkedInBy: FieldValue.delete() });
      tx.delete(db.collection('checkins').doc(id));
    }
  });
  return { ok: true };
});

/** Grants/revokes the admin custom claim. Existing admins only (bootstrap with scripts/set-admin.ts). */
export const setAdminRole = onCall(callOpts, async (req) => {
  requireAdmin(req);
  const email = str(req.data, 'email', 320).toLowerCase();
  const admin = req.data?.admin === true;
  const user = await getAuth().getUserByEmail(email).catch(() => null);
  if (!user) throw new HttpsError('not-found', `No user with email ${email}.`);
  await getAuth().setCustomUserClaims(user.uid, { ...(user.customClaims ?? {}), admin });
  await userRef(user.uid).set({ role: admin ? 'admin' : 'student' }, { merge: true });
  return { ok: true };
});

// ---------------------------------------------------------------------------
// triggers
// ---------------------------------------------------------------------------

/** Deleting an event removes its registrations and check-in logs. */
export const onEventDeleted = onDocumentDeleted('events/{eventId}', async (event) => {
  const eventId = event.params.eventId;
  for (const col of ['registrations', 'checkins']) {
    const snap = await db.collection(col).where('eventId', '==', eventId).get();
    const writer = db.bulkWriter();
    snap.docs.forEach((d) => void writer.delete(d.ref));
    await writer.close();
  }
});

/** Keeps the denormalised name/avatar on a student's registrations in sync with their profile. */
export const onUserUpdated = onDocumentUpdated('users/{uid}', async (event) => {
  const before = event.data?.before.data();
  const after = event.data?.after.data();
  if (!before || !after) return;
  const changed =
    before['avatarUrl'] !== after['avatarUrl'] ||
    before['firstName'] !== after['firstName'] ||
    before['lastName'] !== after['lastName'];
  if (!changed) return;
  const regs = await db.collection('registrations').where('uid', '==', event.params.uid).get();
  const writer = db.bulkWriter();
  regs.docs.forEach(
    (d) =>
      void writer.update(d.ref, {
        avatarUrl: after['avatarUrl'] ?? null,
        studentName: `${after['firstName'] ?? ''} ${after['lastName'] ?? ''}`.trim()
      })
  );
  await writer.close();
});

function serialize(id: string, reg: Record<string, unknown>) {
  const toIso = (v: unknown) =>
    v instanceof Date ? v.toISOString() : (v as { toDate?: () => Date } | null)?.toDate?.().toISOString() ?? null;
  return {
    id,
    uid: reg['uid'],
    eventId: reg['eventId'],
    studentName: reg['studentName'],
    studentNumber: reg['studentNumber'] ?? null,
    avatarUrl: reg['avatarUrl'] ?? null,
    status: reg['status'],
    registeredAt: toIso(reg['registeredAt']),
    checkedInAt: toIso(reg['checkedInAt'])
  };
}
