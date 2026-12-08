import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular';
import { createTestBackend, provideTestBackend, TestBackend } from '../../testing/test-backend';
import { StudentDashboardPage } from './student-dashboard/student-dashboard.page';
import { AdminDashboardPage } from './admin-dashboard/admin-dashboard.page';
import { EventService } from '../core/services/event.service';
import { AuthService } from '../core/services/auth.service';

async function setup(backend: TestBackend) {
  await TestBed.configureTestingModule({
    imports: [StudentDashboardPage, AdminDashboardPage],
    providers: [provideIonicAngular(), provideRouter([]), provideTestBackend(backend)]
  }).compileComponents();
}

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('Dashboards (in-memory backend)', () => {
  let backend: TestBackend;

  beforeEach(async () => {
    backend = createTestBackend();
    await backend.auth.createAccount(
      { firstName: 'Juan', lastName: 'Dela Cruz', email: 'juan@test.dev', role: 'student', studentNumber: '20-1234' },
      'student-pass-1'
    );
    await backend.auth.createAccount(
      { firstName: 'Ada', lastName: 'Admin', email: 'admin@test.dev', role: 'admin' },
      'admin-pass-123'
    );
    await setup(backend);
  });

  it('student dashboard renders profile, locked pending pass, and live registrations until admin approval', async () => {
    await backend.auth.signIn('20-1234', 'student-pass-1');
    const fixture = TestBed.createComponent(StudentDashboardPage);
    fixture.detectChanges();
    const events = TestBed.inject(EventService);
    const reg = await events.register('evt_web_design');
    expect(reg.status).toBe('Pending');
    await flush();
    fixture.detectChanges();

    const page = fixture.componentInstance;
    expect(page.scheduleItems().map((i) => i.event.id)).toEqual(['evt_web_design']);
    let text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Welcome, Juan!');
    expect(text).toContain('Participant Pass');
    expect(text).toContain('Web Design');
    expect(text).toContain('Pending Admin Confirmation');
    expect(text).toContain('QR Pass Locked (Pending Approval)');

    // Admin approves registration -> pass unlocks
    await backend.auth.signIn('admin@test.dev', 'admin-pass-123');
    await events.approveRegistration(reg.id);
    await backend.auth.signIn('20-1234', 'student-pass-1');
    await flush();
    fixture.detectChanges();

    text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Registered');
    expect(text).toContain('Show My QR');
  });

  it('admin dashboard shows metrics from live data', async () => {
    await backend.auth.signIn('20-1234', 'student-pass-1');
    await TestBed.inject(EventService).register('evt_gamecon');
    await backend.auth.signIn('admin@test.dev', 'admin-pass-123');
    expect(TestBed.inject(AuthService).isAdmin()).toBe(true);

    const fixture = TestBed.createComponent(AdminDashboardPage);
    fixture.detectChanges();
    await flush();
    fixture.detectChanges();
    expect(fixture.componentInstance.metrics()).toEqual({
      registeredStudentsCount: 1,
      activeEventsCount: 15,
      checkedInTodayCount: 0
    });
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Administrator Console');
  });
});
