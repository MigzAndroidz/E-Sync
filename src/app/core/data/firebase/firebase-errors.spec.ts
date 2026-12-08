import { FirebaseError } from 'firebase/app';
import { mapFirebaseError } from './firebase-errors';
import { AppError } from '../app-error';

const fnError = (code: string, message: string, details?: unknown) =>
  Object.assign(new FirebaseError(code, message), { details });

describe('mapFirebaseError', () => {
  it('never reveals whether an account exists on sign-in failures', () => {
    for (const code of ['auth/invalid-credential', 'auth/user-not-found', 'auth/wrong-password']) {
      const err = mapFirebaseError(new FirebaseError(code, 'x'));
      expect(err.code).toBe('invalid-credentials');
      expect(err.message).toBe('Invalid Student ID / email or password.');
    }
  });

  it('maps callable errors including check-in reasons', () => {
    expect(mapFirebaseError(fnError('functions/resource-exhausted', 'Full')).code).toBe('event-full');
    expect(mapFirebaseError(fnError('functions/already-exists', 'Dup')).code).toBe('already-registered');
    expect(mapFirebaseError(fnError('functions/deadline-exceeded', 'Expired', { reason: 'expired' })).code).toBe('expired-token');
    expect(mapFirebaseError(fnError('functions/deadline-exceeded', 'timeout')).code).toBe('offline');
    expect(mapFirebaseError(fnError('functions/failed-precondition', 'Other event', { reason: 'wrong-event' })).code).toBe('wrong-event');
    expect(mapFirebaseError(fnError('functions/invalid-argument', 'Bad', { reason: 'bad-signature' })).code).toBe('invalid-token');
  });

  it('passes AppErrors through untouched', () => {
    const e = new AppError('locked', 'nope');
    expect(mapFirebaseError(e)).toBe(e);
  });
});

describe('mapFirebaseError (Firestore, Spark mode)', () => {
  it('maps transaction contention and rules denials', () => {
    expect(mapFirebaseError(new FirebaseError('aborted', 'x')).message).toMatch(/try again/);
    expect(mapFirebaseError(new FirebaseError('permission-denied', 'x')).code).toBe('permission-denied');
    expect(mapFirebaseError(new FirebaseError('unavailable', 'x')).code).toBe('offline');
  });
});
