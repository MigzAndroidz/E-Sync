import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { UserRole } from '../models';
import { AuthService } from '../services/auth.service';

/**
 * Waits for the session to be restored, then allows only users with `requiredRole`.
 * Signed-out users go to /home; users with the other role go to their own dashboard.
 * NOTE: this is UX only. Data access is enforced server-side (Firestore rules / Functions).
 */
export function roleGuard(requiredRole: UserRole): CanActivateFn {
  return async () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    const user = await auth.whenReady();
    if (!user) return router.createUrlTree(['/home']);
    if (user.role !== requiredRole) return router.createUrlTree([auth.homeRouteFor(user)]);
    return true;
  };
}
