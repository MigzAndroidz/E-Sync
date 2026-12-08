import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { IonButton, IonContent, IonIcon, IonRippleEffect } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  checkmarkDoneCircleOutline,
  chevronForwardOutline,
  logOutOutline,
  peopleOutline,
  qrCodeOutline,
  shieldCheckmarkOutline,
  statsChartOutline
} from 'ionicons/icons';
import { catchError, of } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { EventService } from '../../core/services/event.service';
import { FeedbackService } from '../../core/services/feedback.service';
import { summaryMetrics } from '../../core/domain/analytics';
import { ProfileCardComponent } from '../../shared/components/profile-card/profile-card.component';
import { ScannerModalComponent } from './components/scanner-modal/scanner-modal.component';
import { RosterModalComponent } from './components/roster-modal/roster-modal.component';
import { AnalyticsModalComponent } from './components/analytics-modal/analytics-modal.component';

type AdminModal = 'scanner' | 'roster' | 'analytics';

@Component({
  selector: 'app-admin-dashboard',
  templateUrl: './admin-dashboard.page.html',
  styleUrls: ['./admin-dashboard.page.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    IonButton,
    IonContent,
    IonIcon,
    IonRippleEffect,
    ProfileCardComponent,
    ScannerModalComponent,
    RosterModalComponent,
    AnalyticsModalComponent
  ]
})
export class AdminDashboardPage {
  private readonly auth = inject(AuthService);
  private readonly eventService = inject(EventService);
  private readonly feedback = inject(FeedbackService);
  private readonly router = inject(Router);

  readonly user = this.auth.user;
  readonly openModal = signal<AdminModal | null>(null);

  readonly events = toSignal(
    this.eventService.events$.pipe(catchError((err) => this.onStreamError(err))),
    { initialValue: [] }
  );
  readonly registrations = toSignal(
    this.eventService.allRegistrations$().pipe(catchError((err) => this.onStreamError(err))),
    { initialValue: [] }
  );
  readonly metrics = computed(() => summaryMetrics(this.events(), this.registrations()));

  constructor() {
    addIcons({
      checkmarkDoneCircleOutline,
      chevronForwardOutline,
      logOutOutline,
      peopleOutline,
      qrCodeOutline,
      shieldCheckmarkOutline,
      statsChartOutline
    });
  }

  onImgError(event: Event): void {
    const img = event.target as HTMLImageElement | null;
    if (img && !img.src.endsWith('assets/logo.jpg')) img.src = 'assets/logo.jpg';
  }

  async onLogout(): Promise<void> {
    this.openModal.set(null);
    (document.activeElement as HTMLElement | null)?.blur();
    const done = await this.feedback.run(() => this.auth.signOut(), 'Signed out of the admin portal.');
    if (done.ok) await this.router.navigateByUrl('/home', { replaceUrl: true });
  }

  private onStreamError(err: unknown) {
    void this.feedback.error(err, 'Could not load live data.');
    return of([]);
  }
}
