import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import {
  IonBadge,
  IonButton,
  IonContent,
  IonIcon,
  IonRippleEffect,
  ToastController,
  ViewWillLeave
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  calendarOutline,
  chevronForwardOutline,
  cloudOfflineOutline,
  locationOutline,
  logOutOutline,
  personOutline,
  qrCodeOutline,
  schoolOutline,
  shieldCheckmarkOutline,
  timeOutline,
  trophyOutline,
  wifiOutline
} from 'ionicons/icons';
import { AuthService, SafeUser } from '../../services/auth';

type EventStatus = 'Registered' | 'Checked-in' | 'Pending';

interface MockStudentEvent {
  name: string;
  status: EventStatus;
}

interface MockEventSchedule {
  title: string;
  date: string;
  time: string;
  venue: string;
}

@Component({
  selector: 'app-student-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    IonBadge,
    IonButton,
    IonContent,
    IonIcon,
    IonRippleEffect
  ],
  template: `
    <ion-content class="dashboard-content">
      <div class="dashboard-wrapper">
        <div class="dashboard-container">

          <!-- Top Header -->
          <header class="dash-header">
            <div class="header-status-row">
              <div class="role-pill student-pill">
                <ion-icon name="school-outline" aria-hidden="true"></ion-icon>
                <span>Student Participant</span>
              </div>
              <div
                class="sync-pill"
                [class.online]="isOnline"
                [class.offline]="!isOnline"
                role="status"
                aria-live="polite">
                <span class="sync-dot" aria-hidden="true"></span>
                <ion-icon
                  [name]="isOnline ? 'wifi-outline' : 'cloud-offline-outline'"
                  aria-hidden="true">
                </ion-icon>
                <span>{{ isOnline ? 'Online' : 'Offline - pending sync' }}</span>
              </div>
            </div>

            <div class="logo-badge">
              <img src="assets/logo.png" alt="VITS Logo" class="dash-logo" (error)="onImgError($event)" />
            </div>
            <h1 class="welcome-title">Welcome, {{ user?.firstName || 'Student' }}!</h1>
            <p class="welcome-subtitle">E-Sync • ITlympics Official Registration Portal</p>
          </header>

          <!-- Student Profile Card -->
          <section class="profile-card" aria-label="Participant profile">
            <div class="profile-info">
              <div class="avatar-circle" aria-hidden="true">
                <ion-icon name="person-outline"></ion-icon>
              </div>
              <div class="profile-text">
                <h2>{{ user?.firstName }} {{ user?.lastName }}</h2>
                <p>{{ user?.email }}</p>
              </div>
            </div>
            <div class="reg-status">
              <ion-icon name="shield-checkmark-outline" aria-hidden="true"></ion-icon>
              <span>Registration Status: <strong>Verified</strong></span>
            </div>
          </section>

          <!-- Hero Card: Participant Pass -->
          <div
            class="hero-pass-card ion-activatable"
            role="button"
            tabindex="0"
            [attr.aria-expanded]="isQrExpanded"
            aria-label="Participant Pass"
            (click)="toggleQrCode()"
            (keydown.enter)="toggleQrCode()"
            (keydown.space)="$event.preventDefault(); toggleQrCode()">
            <ion-ripple-effect></ion-ripple-effect>

            <div class="hero-card-top">
              <div class="hero-title-group">
                <div class="card-icon hero-icon" aria-hidden="true">
                  <ion-icon name="qr-code-outline"></ion-icon>
                </div>
                <div>
                  <span class="hero-eyebrow">Official Event Credential</span>
                  <h3>Participant Pass</h3>
                  <p class="badge-id-text">Badge ID: <strong>{{ user?.id || 'VITS-2026' }}</strong></p>
                </div>
              </div>
              <ion-icon
                name="chevron-forward-outline"
                class="card-chevron"
                [class.rotated]="isQrExpanded"
                aria-hidden="true">
              </ion-icon>
            </div>

            <!-- TODO: Replace with dedicated QR generator component bound to user?.id -->
            <div class="qr-slot-placeholder" [class.expanded]="isQrExpanded">
              <div class="qr-frame" aria-hidden="true">
                <ion-icon name="qr-code-outline" class="qr-placeholder-icon"></ion-icon>
              </div>
              <div class="qr-slot-meta">
                <span class="qr-slot-title">
                  {{ isQrExpanded ? 'Participant QR Pass Ready' : 'QR Code Slot' }}
                </span>
                <span class="qr-slot-sub">
                  ID: {{ user?.id || 'VITS-2026' }}
                </span>
              </div>
            </div>

            <button
              type="button"
              class="show-qr-btn"
              (click)="onShowQrClick($event)">
              <ion-icon name="qr-code-outline" aria-hidden="true"></ion-icon>
              <span>{{ isQrExpanded ? 'Hide My QR' : 'Show My QR' }}</span>
            </button>
          </div>

          <!-- Interactive Feature Cards -->
          <div class="cards-grid">
            <!-- My Events (Mock UI data until event API is connected) -->
            <button
              type="button"
              class="feature-card ion-activatable"
              (click)="onCardTap('My Events')">
              <ion-ripple-effect></ion-ripple-effect>
              <div class="card-header-row">
                <div class="card-title-wrap">
                  <div class="card-icon" aria-hidden="true">
                    <ion-icon name="trophy-outline"></ion-icon>
                  </div>
                  <h4>My Events</h4>
                </div>
                <ion-icon name="chevron-forward-outline" class="card-chevron" aria-hidden="true"></ion-icon>
              </div>

              <div class="events-list">
                @for (evt of mockEvents; track evt.name) {
                  <div class="event-chip-row">
                    <span class="event-name">{{ evt.name }}</span>
                    <ion-badge
                      class="status-badge"
                      [class.status-checked]="evt.status === 'Checked-in'"
                      [class.status-registered]="evt.status === 'Registered'"
                      [class.status-pending]="evt.status === 'Pending'">
                      {{ evt.status }}
                    </ion-badge>
                  </div>
                }
              </div>
            </button>

            <!-- Event Schedule (Structured placeholder layout) -->
            <button
              type="button"
              class="feature-card ion-activatable"
              (click)="onCardTap('Event Schedule')">
              <ion-ripple-effect></ion-ripple-effect>
              <div class="card-header-row">
                <div class="card-title-wrap">
                  <div class="card-icon" aria-hidden="true">
                    <ion-icon name="calendar-outline"></ion-icon>
                  </div>
                  <div>
                    <h4>Event Schedule</h4>
                    <span class="schedule-subtitle">{{ mockSchedule.title }}</span>
                  </div>
                </div>
                <ion-icon name="chevron-forward-outline" class="card-chevron" aria-hidden="true"></ion-icon>
              </div>

              <div class="schedule-meta-grid">
                <div class="schedule-meta-row">
                  <ion-icon name="calendar-outline" aria-hidden="true"></ion-icon>
                  <span class="meta-label">Date:</span>
                  <span class="meta-value">{{ mockSchedule.date }}</span>
                </div>
                <div class="schedule-meta-row">
                  <ion-icon name="time-outline" aria-hidden="true"></ion-icon>
                  <span class="meta-label">Time:</span>
                  <span class="meta-value">{{ mockSchedule.time }}</span>
                </div>
                <div class="schedule-meta-row">
                  <ion-icon name="location-outline" aria-hidden="true"></ion-icon>
                  <span class="meta-label">Venue:</span>
                  <span class="meta-value">{{ mockSchedule.venue }}</span>
                </div>
              </div>
            </button>
          </div>

          <!-- Sign Out Action -->
          <ion-button expand="block" fill="outline" class="signout-btn" (click)="onLogout()">
            <ion-icon slot="start" name="log-out-outline" aria-hidden="true"></ion-icon>
            Sign Out of E-Sync
          </ion-button>

        </div>
      </div>
    </ion-content>
  `,
  styles: [`
    .dashboard-content {
      --background: var(--esync-navy-950);
      background-color: var(--esync-navy-950);
    }

    .dashboard-wrapper {
      display: flex;
      justify-content: center;
      align-items: flex-start;
      min-height: 100dvh;
      padding:
        calc(var(--esync-space-4) + env(safe-area-inset-top))
        calc(var(--esync-space-4) + env(safe-area-inset-right))
        calc(var(--esync-space-5) + env(safe-area-inset-bottom))
        calc(var(--esync-space-4) + env(safe-area-inset-left));
      box-sizing: border-box;
      background: radial-gradient(
        circle at 50% 10%,
        rgba(242, 140, 40, 0.14) 0%,
        rgba(11, 25, 48, 0.96) 65%,
        var(--esync-navy-950) 100%
      );
    }

    .dashboard-container {
      width: 100%;
      max-width: 490px;
      margin: auto 0;
      background: var(--esync-navy-900);
      border: 1px solid var(--esync-border-card);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      border-radius: var(--esync-radius-card);
      padding: var(--esync-space-5) var(--esync-space-4);
      box-sizing: border-box;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55), 0 0 30px rgba(242, 140, 40, 0.06);
    }

    @media (min-width: 390px) {
      .dashboard-container {
        padding: var(--esync-space-5);
      }
    }

    /* Header & Safe-area-protected Logo */
    .dash-header {
      text-align: center;
      margin-bottom: var(--esync-space-5);
      display: flex;
      flex-direction: column;
      align-items: center;
    }

    .header-status-row {
      width: 100%;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: center;
      gap: var(--esync-space-2);
      margin-bottom: var(--esync-space-4);
    }

    .role-pill,
    .sync-pill {
      display: inline-flex;
      align-items: center;
      gap: var(--esync-space-1);
      padding: var(--esync-space-1) var(--esync-space-3);
      border-radius: var(--esync-radius-pill);
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.3px;
      min-height: 28px;
    }

    .student-pill {
      background: var(--esync-info-soft);
      color: #7dd3fc;
      border: 1px solid rgba(56, 189, 248, 0.38);
      text-transform: uppercase;
    }

    .sync-pill {
      border: 1px solid var(--esync-border-subtle);
    }

    .sync-pill.online {
      background: var(--esync-success-soft);
      border-color: rgba(74, 222, 128, 0.4);
      color: #86efac;
    }

    .sync-pill.offline {
      background: var(--esync-warning-soft);
      border-color: var(--esync-orange-border);
      color: #ffbe7b;
    }

    .sync-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: currentColor;
    }

    .logo-badge {
      width: 76px;
      height: 76px;
      min-width: 76px;
      min-height: 76px;
      border-radius: 50%;
      border: 2px solid var(--esync-orange-500);
      box-shadow: 0 4px 16px rgba(242, 140, 40, 0.35);
      margin-bottom: var(--esync-space-3);
      overflow: hidden;
      padding: 2px;
      background: var(--esync-navy-950);
      box-sizing: border-box;
    }

    .dash-logo {
      width: 100%;
      height: 100%;
      border-radius: 50%;
      object-fit: contain;
      display: block;
    }

    .welcome-title {
      font-size: 24px;
      font-weight: 800;
      color: var(--esync-text-primary);
      margin: 0 0 var(--esync-space-1) 0;
      line-height: 1.25;
    }

    .welcome-subtitle {
      font-size: 13px;
      color: var(--esync-text-secondary);
      margin: 0;
    }

    /* Student Profile Card */
    .profile-card {
      background: var(--esync-navy-surface);
      border: 1px solid var(--esync-border-subtle);
      border-radius: var(--esync-radius-inner);
      padding: var(--esync-space-4);
      margin-bottom: var(--esync-space-4);
    }

    .profile-info {
      display: flex;
      align-items: center;
      gap: var(--esync-space-3);
      margin-bottom: var(--esync-space-3);
    }

    .avatar-circle {
      width: 44px;
      height: 44px;
      min-width: 44px;
      border-radius: 50%;
      background: var(--esync-orange-500);
      color: var(--esync-text-on-orange);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 22px;
    }

    .profile-text {
      min-width: 0;
    }

    .profile-text h2 {
      color: var(--esync-text-primary);
      font-size: 16px;
      font-weight: 700;
      margin: 0;
    }

    .profile-text p {
      color: var(--esync-text-secondary);
      font-size: 13px;
      margin: var(--esync-space-1) 0 0 0;
      overflow-wrap: anywhere;
    }

    .reg-status {
      display: flex;
      align-items: center;
      gap: var(--esync-space-2);
      color: #86efac;
      font-size: 13px;
      padding-top: var(--esync-space-3);
      border-top: 1px solid var(--esync-border-subtle);
    }

    /* Hero Card: Participant Pass */
    .hero-pass-card {
      position: relative;
      overflow: hidden;
      background: linear-gradient(145deg, rgba(242, 140, 40, 0.16) 0%, rgba(255, 255, 255, 0.06) 100%);
      border: 1.5px solid var(--esync-orange-border);
      border-radius: var(--esync-radius-card);
      padding: var(--esync-space-4);
      margin-bottom: var(--esync-space-4);
      display: flex;
      flex-direction: column;
      gap: var(--esync-space-4);
      cursor: pointer;
      transition: transform 0.18s ease, border-color 0.2s ease, background 0.2s ease;
    }

    .hero-pass-card:hover {
      border-color: var(--esync-orange-500);
    }

    .hero-pass-card:active {
      transform: scale(0.99);
    }

    .hero-card-top {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: var(--esync-space-3);
    }

    .hero-title-group {
      display: flex;
      align-items: flex-start;
      gap: var(--esync-space-3);
    }

    .hero-eyebrow {
      display: block;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      color: #ffbe7b;
      margin-bottom: var(--esync-space-1);
    }

    .hero-pass-card h3 {
      margin: 0;
      color: var(--esync-text-primary);
      font-size: 19px;
      font-weight: 800;
    }

    .badge-id-text {
      margin: var(--esync-space-1) 0 0 0;
      font-size: 13px;
      color: var(--esync-text-secondary);
    }

    .qr-slot-placeholder {
      display: flex;
      align-items: center;
      gap: var(--esync-space-3);
      padding: var(--esync-space-3);
      border-radius: var(--esync-radius-inner);
      border: 1.5px dashed rgba(242, 140, 40, 0.55);
      background: rgba(11, 25, 48, 0.68);
      transition: all 0.22s ease;
    }

    .qr-slot-placeholder.expanded {
      flex-direction: column;
      text-align: center;
      padding: var(--esync-space-5) var(--esync-space-4);
      background: rgba(11, 25, 48, 0.9);
      border-style: solid;
    }

    .qr-frame {
      width: 56px;
      height: 56px;
      min-width: 56px;
      border-radius: var(--esync-radius-control);
      background: #ffffff;
      color: var(--esync-navy-950);
      display: flex;
      align-items: center;
      justify-content: center;
      transition: width 0.22s ease, height 0.22s ease;
    }

    .qr-slot-placeholder.expanded .qr-frame {
      width: 132px;
      height: 132px;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
    }

    .qr-placeholder-icon {
      font-size: 36px;
      color: var(--esync-navy-950);
    }

    .qr-slot-placeholder.expanded .qr-placeholder-icon {
      font-size: 88px;
    }

    .qr-slot-meta {
      display: flex;
      flex-direction: column;
      gap: var(--esync-space-1);
    }

    .qr-slot-title {
      font-size: 13px;
      font-weight: 700;
      color: var(--esync-text-primary);
    }

    .qr-slot-sub {
      font-size: 12px;
      color: var(--esync-text-secondary);
      font-family: monospace;
    }

    .show-qr-btn {
      width: 100%;
      min-height: var(--esync-touch-min);
      border: none;
      border-radius: var(--esync-radius-pill);
      background: var(--esync-orange-500);
      color: var(--esync-text-on-orange);
      font-size: 14px;
      font-weight: 700;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: var(--esync-space-2);
      cursor: pointer;
      padding: 0 var(--esync-space-4);
      box-shadow: 0 6px 16px rgba(242, 140, 40, 0.3);
      transition: background 0.2s ease, transform 0.15s ease;
    }

    .show-qr-btn:hover {
      background: var(--esync-orange-600);
    }

    .show-qr-btn:active {
      transform: scale(0.99);
    }

    /* Tappable Feature Cards */
    .cards-grid {
      display: grid;
      grid-template-columns: 1fr;
      gap: var(--esync-space-3);
      margin-bottom: var(--esync-space-5);
    }

    .feature-card {
      position: relative;
      overflow: hidden;
      width: 100%;
      min-height: var(--esync-touch-min);
      text-align: left;
      background: var(--esync-navy-surface);
      border: 1px solid var(--esync-border-subtle);
      border-radius: var(--esync-radius-inner);
      padding: var(--esync-space-4);
      display: flex;
      flex-direction: column;
      gap: var(--esync-space-3);
      cursor: pointer;
      transition: background 0.2s ease, border-color 0.2s ease, transform 0.15s ease;
    }

    .feature-card:hover {
      background: var(--esync-navy-surface-hover);
      border-color: var(--esync-border-card);
    }

    .feature-card:active {
      transform: scale(0.99);
    }

    .card-header-row {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--esync-space-3);
    }

    .card-title-wrap {
      display: flex;
      align-items: center;
      gap: var(--esync-space-3);
    }

    .card-icon {
      width: 36px;
      height: 36px;
      min-width: 36px;
      border-radius: var(--esync-radius-control);
      background: var(--esync-orange-soft);
      color: var(--esync-orange-500);
      font-size: 20px;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .hero-icon {
      width: 44px;
      height: 44px;
      min-width: 44px;
      font-size: 24px;
    }

    .feature-card h4 {
      color: var(--esync-text-primary);
      font-size: 16px;
      font-weight: 700;
      margin: 0;
    }

    .schedule-subtitle {
      display: block;
      font-size: 12px;
      color: var(--esync-text-secondary);
      margin-top: 2px;
    }

    .card-chevron {
      font-size: 20px;
      color: var(--esync-text-secondary);
      flex-shrink: 0;
      transition: transform 0.2s ease;
    }

    .card-chevron.rotated {
      transform: rotate(90deg);
    }

    /* My Events Rows & Status Badges */
    .events-list {
      width: 100%;
      display: flex;
      flex-direction: column;
      gap: var(--esync-space-2);
    }

    .event-chip-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--esync-space-2);
      padding: var(--esync-space-2) var(--esync-space-3);
      background: rgba(11, 25, 48, 0.55);
      border: 1px solid var(--esync-border-subtle);
      border-radius: var(--esync-radius-control);
    }

    .event-name {
      color: var(--esync-text-primary);
      font-size: 13.5px;
      font-weight: 600;
    }

    .status-badge {
      padding: var(--esync-space-1) var(--esync-space-2);
      border-radius: var(--esync-radius-pill);
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.2px;
    }

    .status-badge.status-checked {
      --background: var(--esync-success-soft);
      --color: #86efac;
      border: 1px solid rgba(74, 222, 128, 0.4);
    }

    .status-badge.status-registered {
      --background: var(--esync-info-soft);
      --color: #7dd3fc;
      border: 1px solid rgba(56, 189, 248, 0.4);
    }

    .status-badge.status-pending {
      --background: var(--esync-warning-soft);
      --color: #ffbe7b;
      border: 1px solid var(--esync-orange-border);
    }

    /* Event Schedule Structured Layout */
    .schedule-meta-grid {
      width: 100%;
      display: flex;
      flex-direction: column;
      gap: var(--esync-space-2);
      padding-top: var(--esync-space-1);
    }

    .schedule-meta-row {
      display: flex;
      align-items: center;
      gap: var(--esync-space-2);
      font-size: 13px;
      color: var(--esync-text-secondary);
    }

    .schedule-meta-row ion-icon {
      font-size: 16px;
      color: var(--esync-orange-500);
      flex-shrink: 0;
    }

    .meta-label {
      color: var(--esync-text-muted);
      font-weight: 600;
      min-width: 48px;
    }

    .meta-value {
      color: var(--esync-text-primary);
      font-weight: 500;
    }

    /* Sign Out Button */
    .signout-btn {
      --color: var(--esync-danger);
      --border-color: var(--esync-danger-border);
      --border-radius: var(--esync-radius-control);
      font-weight: 700;
      min-height: var(--esync-touch-min);
      height: 48px;
      margin: 0;
    }
  `]
})
export class StudentDashboardPage implements OnInit, OnDestroy, ViewWillLeave {
  user: SafeUser | null = null;
  isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  isQrExpanded = false;

  // MOCK DATA: UI-only event list until backend event registration API is wired
  readonly mockEvents: MockStudentEvent[] = [
    { name: 'Web Development', status: 'Checked-in' },
    { name: 'Mobile App Dev', status: 'Registered' },
    { name: 'Quiz Bee', status: 'Pending' }
  ];

  // MOCK DATA: UI-only schedule details until event schedule API is wired
  readonly mockSchedule: MockEventSchedule = {
    title: 'ITlympics Finals',
    date: 'Date TBD (Placeholder)',
    time: '08:00 AM – 05:00 PM',
    venue: 'Valenzuela City (Venue TBD)'
  };

  private readonly handleOnline = () => {
    this.isOnline = true;
  };

  private readonly handleOffline = () => {
    this.isOnline = false;
  };

  constructor(
    private authService: AuthService,
    private router: Router,
    private toastCtrl: ToastController
  ) {
    addIcons({
      calendarOutline,
      chevronForwardOutline,
      cloudOfflineOutline,
      locationOutline,
      logOutOutline,
      personOutline,
      qrCodeOutline,
      schoolOutline,
      shieldCheckmarkOutline,
      timeOutline,
      trophyOutline,
      wifiOutline
    });
  }

  ngOnInit(): void {
    this.user = this.authService.currentUserValue;
    if (!this.user) {
      this.router.navigate(['/home']);
      return;
    }

    if (typeof window !== 'undefined') {
      this.isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
      window.addEventListener('online', this.handleOnline);
      window.addEventListener('offline', this.handleOffline);
    }
  }

  ngOnDestroy(): void {
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', this.handleOnline);
      window.removeEventListener('offline', this.handleOffline);
    }
  }

  ionViewWillLeave(): void {
    (document.activeElement as HTMLElement)?.blur();
  }

  toggleQrCode(): void {
    this.isQrExpanded = !this.isQrExpanded;
  }

  onShowQrClick(event: Event): void {
    event.stopPropagation();
    this.toggleQrCode();
  }

  async onCardTap(cardTitle: string): Promise<void> {
    const toast = await this.toastCtrl.create({
      message: `${cardTitle} details view coming soon.`,
      duration: 1800,
      position: 'bottom',
      color: 'medium'
    });
    await toast.present();
  }

  onImgError(event: any): void {
    event.target.src = 'assets/logo.jpg';
  }

  async onLogout(): Promise<void> {
    (document.activeElement as HTMLElement)?.blur();
    this.authService.logout().subscribe(async (res) => {
      const toast = await this.toastCtrl.create({
        message: res.message,
        duration: 2500,
        position: 'top',
        color: 'warning'
      });
      await toast.present();
      this.router.navigate(['/home']);
    });
  }
}
