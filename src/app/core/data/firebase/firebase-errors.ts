import { FirebaseError } from 'firebase/app';
import { AppError, AppErrorCode } from '../app-error';

const AUTH: Record<string, [AppErrorCode, string]> = {
  'auth/invalid-credential': ['invalid-credentials', 'Invalid Student ID / email or password.'],
  'auth/wrong-password': ['invalid-credentials', 'Invalid Student ID / email or password.'],
  'auth/user-not-found': ['invalid-credentials', 'Invalid Student ID / email or password.'],
  'auth/invalid-email': ['invalid-argument', 'Please enter a valid email address.'],
  'auth/email-already-in-use': ['email-in-use', 'An account with this email already exists. Please sign in.'],
  'auth/weak-password': ['weak-password', 'Password is too weak. Use at least 8 characters.'],
  'auth/too-many-requests': ['permission-denied', 'Too many attempts. Please wait a moment and try again.'],
  'auth/network-request-failed': ['offline', 'No connection. Please check your internet and try again.']
};

const FUNCTIONS: Record<string, AppErrorCode> = {
  'functions/not-found': 'not-found',
  'functions/already-exists': 'already-registered',
  'functions/resource-exhausted': 'event-full',
  'functions/failed-precondition': 'locked',
  'functions/permission-denied': 'permission-denied',
  'functions/unauthenticated': 'permission-denied',
  'functions/invalid-argument': 'invalid-argument',
  'functions/deadline-exceeded': 'offline',
  'functions/unavailable': 'offline',
  'functions/internal': 'unknown'
};

/** Maps Firebase SDK errors to AppError with a user-safe message. */
export function mapFirebaseError(err: unknown): AppError {
  if (err instanceof AppError) return err;
  if (err instanceof FirebaseError) {
    const auth = AUTH[err.code];
    if (auth) return new AppError(auth[0], auth[1], err);
    const fn = FUNCTIONS[err.code];
    if (fn) {
      const details = (err as FirebaseError & { details?: { reason?: string } }).details;
      let code = fn;
      if (details?.reason === 'wrong-event') code = 'wrong-event';
      if (details?.reason === 'expired') code = 'expired-token';
      if (details?.reason === 'malformed' || details?.reason === 'bad-signature') code = 'invalid-token';
      const message =
        code === 'offline'
          ? 'No connection to the server. Please try again when online.'
          : fn === 'unknown'
            ? 'Server error. Please try again.'
            : err.message;
      return new AppError(code, message, err);
    }
    if (err.code === 'permission-denied' || err.code === 'firestore/permission-denied') {
      return new AppError('permission-denied', 'You do not have permission to do that.', err);
    }
    if (err.code === 'aborted' || err.code === 'failed-precondition') {
      return new AppError('unknown', 'Many people are doing this right now. Please try again.', err);
    }
    if (err.code === 'unavailable') {
      return new AppError('offline', 'You are offline. Changes will sync when you reconnect.', err);
    }
    if (err.code.startsWith('storage/')) {
      return new AppError('unknown', 'Photo upload failed. Please try again.', err);
    }
  }
  return new AppError('unknown', err instanceof Error ? err.message : 'Something went wrong.', err);
}

export async function guard<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    throw mapFirebaseError(err);
  }
}
