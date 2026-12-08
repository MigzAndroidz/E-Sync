import { Injectable, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, firstValueFrom, Observable } from 'rxjs';
import { AuthBackend } from '../data/auth-backend';
import { AppError } from '../data/app-error';
import { AppUser, RegisterUserData } from '../models';
import { compressImageFile } from '../util/image-compress';

/** UI-facing auth facade. Pages use this; the concrete backend is injected. */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly backend = inject(AuthBackend);

  readonly user$: Observable<AppUser | null | undefined> = this.backend.user$;
  /** `undefined` while restoring the session. */
  readonly user = toSignal(this.backend.user$, { initialValue: undefined });
  readonly isAdmin = computed(() => this.user()?.role === 'admin');

  /** Resolves once the session has been restored (signed in or not). */
  whenReady(): Promise<AppUser | null> {
    return firstValueFrom(
      this.backend.user$.pipe(filter((u): u is AppUser | null => u !== undefined))
    );
  }

  signIn(identifier: string, password: string): Promise<AppUser> {
    if (!identifier.trim() || !password) {
      return Promise.reject(new AppError('invalid-argument', 'Enter your Student ID / email and password.'));
    }
    return this.backend.signIn(identifier.trim(), password);
  }

  register(data: RegisterUserData): Promise<AppUser> {
    return this.backend.register(data);
  }

  signOut(): Promise<void> {
    return this.backend.signOut();
  }

  sendPasswordReset(identifier: string): Promise<void> {
    return this.backend.sendPasswordReset(identifier.trim());
  }

  async updateAvatar(file: File): Promise<AppUser> {
    const blob = await compressImageFile(file, 256, 0.82);
    return this.backend.updateAvatar(blob);
  }

  removeAvatar(): Promise<AppUser> {
    return this.backend.updateAvatar(null);
  }

  homeRouteFor(user: AppUser | null | undefined): string {
    if (!user) return '/home';
    return user.role === 'admin' ? '/admin-dashboard' : '/student-dashboard';
  }
}
