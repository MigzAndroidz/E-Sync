import { Routes } from '@angular/router';
import { roleGuard } from './guards/auth.guard';

export const routes: Routes = [
  {
    path: 'home',
    loadComponent: () => import('./home/home.page').then((m) => m.HomePage),
  },
  {
    path: 'student-dashboard',
    canActivate: [roleGuard('student')],
    loadComponent: () =>
      import('./pages/student-dashboard/student-dashboard.page').then(
        (m) => m.StudentDashboardPage
      ),
  },
  {
    path: 'admin-dashboard',
    canActivate: [roleGuard('admin')],
    loadComponent: () =>
      import('./pages/admin-dashboard/admin-dashboard.page').then(
        (m) => m.AdminDashboardPage
      ),
  },
  {
    path: '',
    redirectTo: 'home',
    pathMatch: 'full',
  },
  {
    path: '**',
    redirectTo: 'home',
  },
];
