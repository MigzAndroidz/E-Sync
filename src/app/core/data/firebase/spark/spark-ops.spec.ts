import { Firestore } from 'firebase/firestore';
import { BADGE_TOKEN_PATTERN, checkInWithBadge, newBadgeToken } from './spark-ops';

describe('spark badge tokens', () => {
  it('are 256-bit base64url strings matching the rules pattern', () => {
    const t = newBadgeToken();
    expect(t).toMatch(BADGE_TOKEN_PATTERN);
    const bytes = atob(t.replace(/-/g, '+').replace(/_/g, '/') + '=');
    expect(bytes.length).toBe(32);
  });

  it('do not repeat', () => {
    const set = new Set(Array.from({ length: 2000 }, newBadgeToken));
    expect(set.size).toBe(2000);
  });

  it('check-in rejects malformed / legacy signed tokens before touching Firestore', async () => {
    const db = {} as Firestore;
    for (const bad of ['', 'abc', 'eyJ2IjoxfQ.c2ln', 'x'.repeat(44), 'a b'.repeat(15)]) {
      await expect(checkInWithBadge(db, 'admin', bad, 'e1')).rejects.toMatchObject({ code: 'invalid-token' });
    }
  });
});
