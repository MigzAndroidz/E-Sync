export type AppErrorCode =
  | 'invalid-credentials'
  | 'email-in-use'
  | 'student-number-in-use'
  | 'weak-password'
  | 'not-found'
  | 'permission-denied'
  | 'already-registered'
  | 'event-full'
  | 'locked'
  | 'invalid-token'
  | 'expired-token'
  | 'wrong-event'
  | 'offline'
  | 'invalid-argument'
  | 'unknown';

/** Error with a stable code and a message that is safe to show to the user. */
export class AppError extends Error {
  constructor(
    readonly code: AppErrorCode,
    message: string,
    override readonly cause?: unknown
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export function toUserMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (err instanceof AppError) return err.message;
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}
