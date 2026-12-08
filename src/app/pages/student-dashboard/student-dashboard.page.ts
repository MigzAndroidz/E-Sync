import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { IonBadge, IonButton, IonContent, IonIcon, IonRippleEffect } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  addCircleOutline,
  alertCircleOutline,
  calendarOutline,
  chevronForwardOutline,
  cloudOfflineOutline,
  locationOutline,
  logOutOutline,
  schoolOutline,
  shieldCheckmarkOutline,
  timeOutline,
  trophyOutline,
  wifiOutline
} from 'ionicons/icons';
import { catchError, of, switchMap } from 'rxjs';
import { Registration } from '../../core/models';
import { buildStudentSchedule } from '../../core/domain/schedule';
import { formatDateLabel } from '../../core/util/dates';
import { AuthService } from '../../core/services/auth.service';
import { EventService } from '../../core/services/event.service';
import { FeedbackService } from '../../core/services/feedback.service';
import { ConnectivityService } from '../../core/services/connectivity.service';
import { ProfileCardComponent } from '../../shared/components/profile-card/profile-card.component';
import { ParticipantPassComponent } from './components/participant-pass/participant-pass.component';
import { EventCatalogModalComponent } from './components/event-catalog-modal/event-catalog-modal.component';
import { ScheduleModalComponent } from './components/schedule-modal/schedule-modal.component';

type StudentModal = 'catalog' | 'schedule';

@Component({
  selector: 'app-student-dashboard',
  templateUrl: './student-dashboard.page.html',
  styleUrls: ['./student-dashboard.page.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    IonBadge,
    IonButton,
    IonContent,
    IonIcon,
    IonRippleEffect,
    ProfileCardComponent,
    ParticipantPassComponent,
    EventCatalogModalComponent,
    ScheduleModalComponent
  ]
})
export class StudentDashboardPage {
  private readonly auth = inject(AuthService);
  private readonly eventService = inject(EventService);
  private readonly feedback = inject(FeedbackService);
  private readonly router = inject(Router);

  readonly user = this.auth.user;
  readonly online = inject(ConnectivityService).online;
  readonly openModal = signal<StudentModal | null>(null);
  readonly formatDate = formatDateLabel;

  readonly events = toSignal(
    this.eventService.events$.pipe(catchError((err) => this.onStreamError(err))),
    { initialValue: [] }
  );

  readonly myRegistrations = toSignal(
    toObservable(this.user).pipe(
      switchMap((u) =>
        u ? this.eventService.myRegistrations$(u.uid) : of([] as Registration[])
      ),
      catchError((err) => this.onStreamError(err))
    ),
    { initialValue: [] }
  );

  readonly scheduleItems = computed(() => buildStudentSchedule(this.myRegistrations(), this.events()));
  readonly hasConflict = computed(() => this.scheduleItems().some((i) => i.hasConflict));

  constructor() {
    addIcons({
      addCircleOutline,
      alertCircleOutline,
      calendarOutline,
      chevronForwardOutline,
      cloudOfflineOutline,
      locationOutline,
      logOutOutline,
      schoolOutline,
      shieldCheckmarkOutline,
      timeOutline,
      trophyOutline,
      wifiOutline
    });
  }

  onImgError(event: Event): void {
    const img = event.target as HTMLImageElement | null;
    if (img && !img.src.endsWith('assets/logo.jpg')) img.src = 'assets/logo.jpg';
  }

  async onLogout(): Promise<void> {
    this.openModal.set(null);
    (document.activeElement as HTMLElement | null)?.blur();
    const done = await this.feedback.run(() => this.auth.signOut(), 'You have signed out of E-Sync.');
    if (done.ok) await this.router.navigateByUrl('/home', { replaceUrl: true });
  }

  private onStreamError(err: unknown) {
    void this.feedback.error(err, 'Could not load your events.');
    return of([]);
  }
}
