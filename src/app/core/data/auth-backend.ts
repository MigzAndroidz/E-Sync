import { Observable } from 'rxjs';
import { AppUser, RegisterUserData } from '../models';

/**
 * Authentication + profile backend. Pages never talk to Firebase (or any other
 * implementation) directly; they depend on this abstraction via AuthService.
 */
export abstract class AuthBackend {
  /** `undefined` while the session is still being restored, `null` when signed out. */
  abstract readonly user$: Observable<AppUser | null | undefined>;

  /** Sign in with an email address or a student number. */
  abstract signIn(identifier: string, password: string): Promise<AppUser>;
  /** Self-registration is always a *student* account. */
  abstract register(data: RegisterUserData): Promise<AppUser>;
  abstract signOut(): Promise<void>;
  abstract sendPasswordReset(identifier: string): Promise<void>;
  /** Uploads (or clears when `null`) the current user's avatar and returns the updated profile. */
  abstract updateAvatar(image: Blob | null): Promise<AppUser>;
}
