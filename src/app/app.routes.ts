import { Routes } from '@angular/router';
import { roleGuard } from './core/guards/role.guard';

export const routes: Routes = [
  {
    path: 'home',
    title: 'Sign in | E-Sync',
    loadComponent: () => import('./home/home.page').then((m) => m.HomePage)
  },
  {
    path: 'student-dashboard',
    title: 'Student | E-Sync',
    canActivate: [roleGuard('student')],
    loadComponent: () =>
      import('./pages/student-dashboard/student-dashboard.page').then((m) => m.StudentDashboardPage)
  },
  {
    path: 'admin-dashboard',
    title: 'Admin | E-Sync',
    canActivate: [roleGuard('admin')],
    loadComponent: () =>
      import('./pages/admin-dashboard/admin-dashboard.page').then((m) => m.AdminDashboardPage)
  },
  { path: '', redirectTo: 'home', pathMatch: 'full' },
  { path: '**', redirectTo: 'home' }
];
