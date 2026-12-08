import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, UrlTree } from '@angular/router';
import { roleGuard } from './role.guard';
import { createTestBackend, provideTestBackend, TestBackend } from '../../../testing/test-backend';

describe('roleGuard', () => {
  let backend: TestBackend;

  const run = (role: 'student' | 'admin') =>
    TestBed.runInInjectionContext(() => roleGuard(role)({} as never, {} as never)) as Promise<boolean | UrlTree>;
  const url = (r: boolean | UrlTree) => (r instanceof UrlTree ? TestBed.inject(Router).serializeUrl(r) : r);

  beforeEach(async () => {
    backend = createTestBackend();
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideTestBackend(backend)] });
    await backend.auth.createAccount(
      { firstName: 'Ada', lastName: 'Admin', email: 'admin@test.dev', role: 'admin' },
      'admin-pass-123'
    );
    await backend.auth.createAccount(
      { firstName: 'Sam', lastName: 'Student', email: 'sam@test.dev', role: 'student', studentNumber: '20-1111' },
      'student-pass-123'
    );
  });

  it('redirects signed-out users to /home', async () => {
    expect(url(await run('student'))).toBe('/home');
    expect(url(await run('admin'))).toBe('/home');
  });

  it('lets students into the student dashboard only', async () => {
    await backend.auth.signIn('20-1111', 'student-pass-123');
    expect(await run('student')).toBe(true);
    expect(url(await run('admin'))).toBe('/student-dashboard');
  });

  it('lets admins into the admin dashboard only', async () => {
    await backend.auth.signIn('admin@test.dev', 'admin-pass-123');
    expect(await run('admin')).toBe(true);
    expect(url(await run('student'))).toBe('/admin-dashboard');
  });
});
