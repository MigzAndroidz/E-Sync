import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService, UserRole } from '../services/auth';

/**
 * Ensures the route has an active persisted session in localStorage (`esync_session`)
 * and matches the expected role. Prevents blank reloads and role mismatch rendering.
 */
export function roleGuard(requiredRole: UserRole): CanActivateFn {
  return () => {
    const authService = inject(AuthService);
    const router = inject(Router);
    const user = authService.restoreSession() ?? authService.currentUserValue;

    if (!user) {
      return router.createUrlTree(['/home']);
    }

    if (requiredRole === 'admin' && user.role !== 'admin') {
      return router.createUrlTree(['/student-dashboard']);
    }

    return true;
  };
}
