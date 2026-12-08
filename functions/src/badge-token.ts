import { createHmac, timingSafeEqual } from 'node:crypto';

/** Badge tokens are valid for 5 minutes; the student app refreshes them before expiry. */
export const BADGE_TTL_MS = 5 * 60 * 1000;
/** Max age of an offline-queued scan that the server still accepts (admin scanned while offline). */
export const OFFLINE_SCAN_GRACE_MS = 12 * 60 * 60 * 1000;
/** Allowed clock skew for client-reported scan times. */
export const CLOCK_SKEW_MS = 60 * 1000;

export interface BadgePayload {
  /** version */
  v: 1;
  /** registration id */
  r: string;
  /** event id */
  e: string;
  /** student uid */
  u: string;
  /** issued at (ms) */
  i: number;
  /** expires at (ms) */
  x: number;
}

export type VerifyFailure = 'malformed' | 'bad-signature' | 'expired' | 'wrong-event';

export type VerifyResult = { ok: true; payload: BadgePayload } | { ok: false; reason: VerifyFailure };

const b64url = (buf: Buffer) => buf.toString('base64url');

function sign(data: string, secret: string): Buffer {
  return createHmac('sha256', secret).update(data).digest();
}

export function issueBadgeToken(
  input: { registrationId: string; eventId: string; uid: string },
  secret: string,
  now = Date.now(),
  ttlMs = BADGE_TTL_MS
): { token: string; expiresAt: number } {
  if (!secret || secret.length < 32) throw new Error('Badge signing secret must be at least 32 characters.');
  const payload: BadgePayload = { v: 1, r: input.registrationId, e: input.eventId, u: input.uid, i: now, x: now + ttlMs };
  const body = b64url(Buffer.from(JSON.stringify(payload), 'utf8'));
  const sig = b64url(sign(body, secret));
  return { token: `${body}.${sig}`, expiresAt: payload.x };
}

/**
 * Verifies signature, expiry and event binding.
 * `scannedAt` (client-reported, admin only) lets an offline-queued scan be accepted if it was
 * scanned before expiry, within OFFLINE_SCAN_GRACE_MS, and not in the future.
 */
export function verifyBadgeToken(
  token: string,
  secret: string,
  expectedEventId: string,
  now = Date.now(),
  scannedAt?: number
): VerifyResult {
  if (typeof token !== 'string' || token.length > 2048) return { ok: false, reason: 'malformed' };
  const parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return { ok: false, reason: 'malformed' };
  const [body, sigPart] = parts;

  const expected = sign(body, secret);
  let given: Buffer;
  try {
    given = Buffer.from(sigPart, 'base64url');
  } catch {
    return { ok: false, reason: 'malformed' };
  }
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return { ok: false, reason: 'bad-signature' };
  }

  let payload: BadgePayload;
  try {
    payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as BadgePayload;
  } catch {
    return { ok: false, reason: 'malformed' };
  }
  if (
    payload?.v !== 1 ||
    typeof payload.r !== 'string' ||
    typeof payload.e !== 'string' ||
    typeof payload.u !== 'string' ||
    typeof payload.x !== 'number'
  ) {
    return { ok: false, reason: 'malformed' };
  }

  const effectiveTime = effectiveScanTime(now, scannedAt);
  if (effectiveTime > payload.x) return { ok: false, reason: 'expired' };
  if (payload.e !== expectedEventId) return { ok: false, reason: 'wrong-event' };
  return { ok: true, payload };
}

/** Uses the client scan time only when it is plausible; otherwise server time. */
export function effectiveScanTime(now: number, scannedAt?: number): number {
  if (typeof scannedAt !== 'number' || !Number.isFinite(scannedAt)) return now;
  if (scannedAt > now + CLOCK_SKEW_MS) return now; // future: ignore
  if (now - scannedAt > OFFLINE_SCAN_GRACE_MS) return now; // too old: ignore
  return Math.min(scannedAt, now);
}
