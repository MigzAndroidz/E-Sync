import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular';
import { firstValueFrom } from 'rxjs';
import { AuthService } from './services/auth';
import { EventService, OFFICIAL_ITLYMPICS_EVENTS } from './services/event.service';
import { StudentDashboardPage } from './pages/student-dashboard/student-dashboard.page';
import { AdminDashboardPage } from './pages/admin-dashboard/admin-dashboard.page';
import { routes } from './app.routes';

describe('E-Sync Unified Auth, 15 Events, Avatar Sync, CRUD & QR Check-in Flow', () => {
  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();

    await TestBed.configureTestingModule({
      imports: [StudentDashboardPage, AdminDashboardPage],
      providers: [provideIonicAngular(), provideRouter(routes)]
    }).compileComponents();
  });

  it('seeds all 15 official ITlympics events and resolves unified login roles', async () => {
    const authService = TestBed.inject(AuthService);
    const eventService = TestBed.inject(EventService);

    expect(OFFICIAL_ITLYMPICS_EVENTS.length).toBe(15);
    expect(eventService.eventsSnapshot.length).toBe(15);
    expect(eventService.eventsSnapshot.map((e) => e.title)).toEqual([
      'PC Assembly and Disassembly',
      'Database Programming',
      'Web Design',
      'PC Networking',
      'Java Programming',
      'C# Programming',
      'Python Programming',
      'IT Quiz Bee',
      'Cybersecurity',
      'Linux Administration',
      'Motion Graphics',
      'Digital Poster Making',
      'Battle of the Bands',
      'GameCon',
      'IT Film Fest'
    ]);

    const studentRes = await firstValueFrom(
      authService.login({ identifier: '20-1234', password: '01/01/2005' })
    );
    expect(studentRes.user.role).toBe('student');
    expect(authService.restoreSession()?.id).toBe('esync_stu_001');

    const adminRes = await firstValueFrom(
      authService.login({ identifier: 'admin@vits.edu.ph', password: 'admin123' })
    );
    expect(adminRes.user.role).toBe('admin');

    const officerRes = await firstValueFrom(
      authService.login({ identifier: 'officer@vits.edu.ph', password: 'officer123' })
    );
    expect(officerRes.user.role).toBe('admin');
  }, 15000);

  it('completes end-to-end flow: avatar upload -> 15-event registration -> schedule -> admin CRUD & QR check-in', async () => {
    const authService = TestBed.inject(AuthService);
    const eventService = TestBed.inject(EventService);
    const router = TestBed.inject(Router);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    // 1. Student logs in & sees empty state
    const studentLogin = await firstValueFrom(
      authService.login({ identifier: '20-1234', password: '01/01/2005' })
    );
    const studentFixture = TestBed.createComponent(StudentDashboardPage);
    const studentCmp = studentFixture.componentInstance;
    studentFixture.detectChanges();

    await studentCmp.generateQrCode();
    expect(studentCmp.qrCodeDataUrl.startsWith('data:image/png;base64,')).toBe(true);
    expect(studentCmp.scheduleItems.length).toBe(0);
    expect(studentFixture.nativeElement.textContent).toContain(
      "You haven't registered for any events yet"
    );

    // 2. Upload student avatar & sync
    const fakeAvatar = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
    const updatedStudent = authService.updateUserAvatar(fakeAvatar);
    expect(updatedStudent?.avatarUrl).toBe(fakeAvatar);
    eventService.syncStudentAvatar(studentLogin.user.id, fakeAvatar);

    // 3. Student registers for PC Assembly & overlapping Database Programming
    expect(eventService.registerStudent(updatedStudent!, 'evt_pc_assembly').ok).toBe(true);
    expect(eventService.registerStudent(updatedStudent!, 'evt_database').ok).toBe(true);
    studentFixture.detectChanges();

    expect(studentCmp.scheduleItems.length).toBe(2);
    expect(studentCmp.hasAnyScheduleConflict).toBe(true);
    expect(studentFixture.nativeElement.textContent).toContain('PC Assembly and Disassembly');
    expect(studentFixture.nativeElement.textContent).toContain('Database Programming');

    // 4. Admin logs in via unified form
    await firstValueFrom(
      authService.login({ identifier: 'admin@vits.edu.ph', password: 'admin123' })
    );
    const adminFixture = TestBed.createComponent(AdminDashboardPage);
    const adminCmp = adminFixture.componentInstance;
    adminFixture.detectChanges();

    expect(adminCmp.metrics.registeredStudentsCount).toBe(3);
    expect(adminCmp.metrics.activeEventsCount).toBe(15);
    expect(adminCmp.metrics.checkedInTodayCount).toBe(1);

    // Admin QR scan / Badge lookup sees student's uploaded avatar & checks them in
    adminCmp.handleScannedQrData('esync_stu_001');
    expect(adminCmp.scannedRegistrations.length).toBe(2);
    expect(adminCmp.scannedRegistrations[0].avatarUrl).toBe(fakeAvatar);

    await adminCmp.checkInAllScanned();
    adminFixture.detectChanges();
    expect(adminCmp.metrics.checkedInTodayCount).toBe(3);

    // Admin Events CRUD: Create, Edit, Delete
    adminCmp.eventForm.patchValue({
      title: 'Cloud Architecture Hackathon',
      category: 'Cloud',
      date: '2026-12-15',
      time: '09:00 AM - 12:00 PM',
      venue: 'VITS Innovation Hub',
      capacity: 25,
      description: 'Cloud deployment competition.'
    });
    adminCmp.saveEvent();
    const createdEvent = eventService.eventsSnapshot.find(
      (e) => e.title === 'Cloud Architecture Hackathon'
    );
    expect(createdEvent).toBeTruthy();
    expect(studentCmp.availableEvents.length).toBe(16);

    adminCmp.startEditEvent(createdEvent!);
    adminCmp.eventForm.patchValue({ venue: 'Updated VITS Hall' });
    adminCmp.saveEvent();
    expect(
      eventService.eventsSnapshot.find((e) => e.id === createdEvent!.id)?.venue
    ).toBe('Updated VITS Hall');

    adminCmp.deleteEvent(createdEvent!);
    expect(eventService.eventsSnapshot.length).toBe(15);

    // Admin Participants CRUD: Add & Edit & Remove
    adminCmp.participantForm.patchValue({
      studentName: 'Ana Cruz',
      studentId: 'esync_stu_099',
      studentNumber: '23-0099',
      eventId: 'evt_cybersecurity',
      status: 'Registered'
    });
    adminCmp.saveParticipant();
    const addedReg = eventService.findRegistrationsByBadge('esync_stu_099')[0];
    expect(addedReg?.studentName).toBe('Ana Cruz');

    adminCmp.startEditRegistration(addedReg);
    adminCmp.participantForm.patchValue({ studentName: 'Ana Maria Cruz', status: 'Checked-in' });
    adminCmp.saveParticipant();
    expect(eventService.findRegistrationsByBadge('esync_stu_099')[0].studentName).toBe(
      'Ana Maria Cruz'
    );

    adminCmp.removeRegistration(addedReg);
    expect(eventService.findRegistrationsByBadge('esync_stu_099').length).toBe(0);
  }, 15000);
});
