import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  BADGE_TTL_MS,
  CLOCK_SKEW_MS,
  OFFLINE_SCAN_GRACE_MS,
  effectiveScanTime,
  issueBadgeToken,
  verifyBadgeToken
} from '../../src/badge-token';

const SECRET = 'x'.repeat(48);
const T0 = Date.UTC(2026, 11, 12, 1, 0, 0);
const input = { registrationId: 'evt1_uid1', eventId: 'evt1', uid: 'uid1' };

describe('badge tokens', () => {
  it('round-trips a valid token', () => {
    const { token, expiresAt } = issueBadgeToken(input, SECRET, T0);
    expect(expiresAt).toBe(T0 + BADGE_TTL_MS);
    const res = verifyBadgeToken(token, SECRET, 'evt1', T0 + 1000);
    expect(res).toEqual({ ok: true, payload: { v: 1, r: 'evt1_uid1', e: 'evt1', u: 'uid1', i: T0, x: expiresAt } });
  });

  it('refuses weak secrets', () => {
    expect(() => issueBadgeToken(input, 'short', T0)).toThrow(/32 characters/);
  });

  it('rejects tokens signed with another secret', () => {
    const { token } = issueBadgeToken(input, 'y'.repeat(48), T0);
    expect(verifyBadgeToken(token, SECRET, 'evt1', T0)).toEqual({ ok: false, reason: 'bad-signature' });
  });

  it('rejects a tampered payload (e.g. swapped registration id)', () => {
    const { token } = issueBadgeToken(input, SECRET, T0);
    const [, sig] = token.split('.');
    const forgedBody = Buffer.from(JSON.stringify({ v: 1, r: 'evt1_other', e: 'evt1', u: 'other', i: T0, x: T0 + 1e9 })).toString('base64url');
    expect(verifyBadgeToken(`${forgedBody}.${sig}`, SECRET, 'evt1', T0)).toEqual({ ok: false, reason: 'bad-signature' });
  });

  it('rejects malformed input', () => {
    for (const t of ['', 'abc', 'a.b.c', '.sig', 'body.', 'x'.repeat(3000)]) {
      expect(verifyBadgeToken(t, SECRET, 'evt1', T0).ok).toBe(false);
    }
    expect(verifyBadgeToken(123 as unknown as string, SECRET, 'evt1', T0)).toEqual({ ok: false, reason: 'malformed' });
  });

  it('rejects correctly signed but structurally invalid payloads', () => {
    // Correctly signed with the real secret, but wrong version / missing fields.
    const body = Buffer.from(JSON.stringify({ v: 2, r: 'a', e: 'evt1', u: 'b', x: T0 + 1000 })).toString('base64url');
    const sig = createHmac('sha256', SECRET).update(body).digest('base64url');
    expect(verifyBadgeToken(`${body}.${sig}`, SECRET, 'evt1', T0)).toEqual({ ok: false, reason: 'malformed' });
  });

  it('rejects expired tokens', () => {
    const { token, expiresAt } = issueBadgeToken(input, SECRET, T0);
    expect(verifyBadgeToken(token, SECRET, 'evt1', expiresAt).ok).toBe(true);
    expect(verifyBadgeToken(token, SECRET, 'evt1', expiresAt + 1)).toEqual({ ok: false, reason: 'expired' });
  });

  it('binds the token to its event', () => {
    const { token } = issueBadgeToken(input, SECRET, T0);
    expect(verifyBadgeToken(token, SECRET, 'evt2', T0)).toEqual({ ok: false, reason: 'wrong-event' });
  });

  it('accepts an offline-queued scan made before expiry', () => {
    const { token } = issueBadgeToken(input, SECRET, T0);
    const syncedAt = T0 + 2 * 60 * 60 * 1000; // synced 2 h later
    expect(verifyBadgeToken(token, SECRET, 'evt1', syncedAt).ok).toBe(false);
    expect(verifyBadgeToken(token, SECRET, 'evt1', syncedAt, T0 + 60_000).ok).toBe(true);
  });

  it('ignores implausible client scan times', () => {
    const now = T0;
    expect(effectiveScanTime(now)).toBe(now);
    expect(effectiveScanTime(now, Number.NaN)).toBe(now);
    expect(effectiveScanTime(now, now + CLOCK_SKEW_MS + 1)).toBe(now); // future
    expect(effectiveScanTime(now, now + CLOCK_SKEW_MS)).toBe(now); // small skew clamps to now
    expect(effectiveScanTime(now, now - OFFLINE_SCAN_GRACE_MS - 1)).toBe(now); // too old
    expect(effectiveScanTime(now, now - 1000)).toBe(now - 1000);

    const { token } = issueBadgeToken(input, SECRET, T0);
    const muchLater = T0 + OFFLINE_SCAN_GRACE_MS + 10 * 60 * 1000;
    expect(verifyBadgeToken(token, SECRET, 'evt1', muchLater, T0 + 1000)).toEqual({ ok: false, reason: 'expired' });
  });
});
