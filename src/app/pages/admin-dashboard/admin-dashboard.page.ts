import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import {
  IonButton,
  IonContent,
  IonIcon,
  IonRippleEffect,
  ToastController,
  ViewWillLeave
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  checkmarkDoneCircleOutline,
  chevronForwardOutline,
  logOutOutline,
  peopleOutline,
  personOutline,
  qrCodeOutline,
  shieldCheckmarkOutline,
  statsChartOutline
} from 'ionicons/icons';
import { AuthService, SafeUser } from '../../services/auth';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    IonButton,
    IonContent,
    IonIcon,
    IonRippleEffect
  ],
  template: `
    <ion-content class="dashboard-content">
      <div class="dashboard-wrapper">
        <div class="dashboard-container">

          <!-- Admin Header -->
          <header class="dash-header">
            <div class="logo-badge">
              <img src="assets/logo.png" alt="VITS Logo" class="dash-logo" (error)="onImgError($event)" />
            </div>
            <div class="role-pill admin-pill">
              <ion-icon name="shield-checkmark-outline" aria-hidden="true"></ion-icon>
              <span>VITS Administrator Portal</span>
            </div>
            <h1 class="welcome-title">Administrator Console</h1>
            <p class="welcome-subtitle">E-Sync • ITlympics Registration &amp; Verification Control</p>
          </header>

          <!-- Admin Profile Card -->
          <section class="profile-card" aria-label="Administrator profile">
            <div class="profile-info">
              <div class="avatar-circle" aria-hidden="true">
                <ion-icon name="person-outline"></ion-icon>
              </div>
              <div class="profile-text">
                <h2>{{ user?.firstName }} {{ user?.lastName }}</h2>
                <p>{{ user?.email }}</p>
              </div>
            </div>
            <div class="admin-privilege">
              <ion-icon name="checkmark-done-circle-outline" aria-hidden="true"></ion-icon>
              <span>Full System Governance &amp; Participant Management Active</span>
            </div>
          </section>

          <!-- Stats Grid (Placeholder counts until live metrics API is wired) -->
          <section class="stats-grid" aria-label="Event summary statistics">
            <div class="stat-card">
              <span class="stat-val">342</span>
              <span class="stat-lbl">Registered Students</span>
            </div>
            <div class="stat-card">
              <span class="stat-val">8</span>
              <span class="stat-lbl">Active Events</span>
            </div>
            <div class="stat-card">
              <span class="stat-val">128</span>
              <span class="stat-lbl">Checked-in Today</span>
            </div>
          </section>

          <!-- Action Items -->
          <div class="action-list">
            <button
              type="button"
              class="action-item action-item-primary ion-activatable"
              (click)="onActionTap('Scan QR / Check-in')">
              <ion-ripple-effect></ion-ripple-effect>
              <div class="action-icon-slot primary-slot" aria-hidden="true">
                <ion-icon name="qr-code-outline"></ion-icon>
              </div>
              <div class="action-copy">
                <span class="action-eyebrow">Quick Gate Check-in</span>
                <h3>Scan QR / Check-in</h3>
                <p>Verify participant passes at event entrances</p>
              </div>
              <ion-icon name="chevron-forward-outline" class="card-chevron" aria-hidden="true"></ion-icon>
            </button>

            <button
              type="button"
              class="action-item ion-activatable"
              (click)="onActionTap('Manage Participant Rosters')">
              <ion-ripple-effect></ion-ripple-effect>
              <div class="action-icon-slot" aria-hidden="true">
                <ion-icon name="people-outline"></ion-icon>
              </div>
              <div class="action-copy">
                <h3>Manage Participant Rosters</h3>
                <p>Review and verify university delegations</p>
              </div>
              <ion-icon name="chevron-forward-outline" class="card-chevron" aria-hidden="true"></ion-icon>
            </button>

            <button
              type="button"
              class="action-item ion-activatable"
              (click)="onActionTap('Registration Analytics')">
              <ion-ripple-effect></ion-ripple-effect>
              <div class="action-icon-slot" aria-hidden="true">
                <ion-icon name="stats-chart-outline"></ion-icon>
              </div>
              <div class="action-copy">
                <h3>Registration Analytics</h3>
                <p>Track real-time signups across collegiate departments</p>
              </div>
              <ion-icon name="chevron-forward-outline" class="card-chevron" aria-hidden="true"></ion-icon>
            </button>
          </div>

          <!-- De-emphasized Sign Out Action -->
          <div class="signout-footer">
            <ion-button fill="clear" size="small" class="signout-btn" (click)="onLogout()">
              <ion-icon slot="start" name="log-out-outline" aria-hidden="true"></ion-icon>
              Sign Out of Admin Portal
            </ion-button>
          </div>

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
        rgba(242, 140, 40, 0.16) 0%,
        rgba(11, 25, 48, 0.96) 65%,
        var(--esync-navy-950) 100%
      );
    }

    .dashboard-container {
      width: 100%;
      max-width: 490px;
      margin: auto 0;
      background: var(--esync-navy-900);
      border: 1px solid var(--esync-orange-border);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      border-radius: var(--esync-radius-card);
      padding: var(--esync-space-5) var(--esync-space-4);
      box-sizing: border-box;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.6), 0 0 35px rgba(242, 140, 40, 0.1);
    }

    @media (min-width: 390px) {
      .dashboard-container {
        padding: var(--esync-space-5);
      }
    }

    .dash-header {
      text-align: center;
      margin-bottom: var(--esync-space-5);
      display: flex;
      flex-direction: column;
      align-items: center;
    }

    .logo-badge {
      width: 76px;
      height: 76px;
      min-width: 76px;
      min-height: 76px;
      border-radius: 50%;
      border: 2px solid var(--esync-orange-500);
      box-shadow: 0 4px 20px rgba(242, 140, 40, 0.4);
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

    .role-pill {
      display: inline-flex;
      align-items: center;
      gap: var(--esync-space-1);
      padding: var(--esync-space-1) var(--esync-space-3);
      border-radius: var(--esync-radius-pill);
      font-size: 12px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      margin-bottom: var(--esync-space-2);
      min-height: 28px;
    }

    .admin-pill {
      background: var(--esync-orange-soft);
      color: #ffbe7b;
      border: 1px solid var(--esync-orange-border);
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

    .admin-privilege {
      display: flex;
      align-items: center;
      gap: var(--esync-space-2);
      color: #ffbe7b;
      font-size: 13px;
      font-weight: 500;
      padding-top: var(--esync-space-3);
      border-top: 1px solid var(--esync-border-subtle);
    }

    .stats-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: var(--esync-space-2);
      margin-bottom: var(--esync-space-4);
    }

    .stat-card {
      background: var(--esync-navy-surface);
      border: 1px solid var(--esync-border-subtle);
      border-radius: var(--esync-radius-control);
      padding: var(--esync-space-3) var(--esync-space-2);
      text-align: center;
      display: flex;
      flex-direction: column;
      justify-content: center;
    }

    .stat-val {
      font-size: 20px;
      font-weight: 800;
      color: var(--esync-text-primary);
      line-height: 1.2;
    }

    .stat-lbl {
      font-size: 11px;
      color: var(--esync-text-secondary);
      margin-top: var(--esync-space-1);
      line-height: 1.25;
    }

    .action-list {
      display: flex;
      flex-direction: column;
      gap: var(--esync-space-3);
      margin-bottom: var(--esync-space-4);
    }

    .action-item {
      position: relative;
      overflow: hidden;
      width: 100%;
      min-height: var(--esync-touch-min);
      display: flex;
      align-items: center;
      gap: var(--esync-space-3);
      text-align: left;
      background: var(--esync-navy-surface);
      border: 1px solid var(--esync-border-subtle);
      border-radius: var(--esync-radius-inner);
      padding: var(--esync-space-3) var(--esync-space-4);
      cursor: pointer;
      transition: background 0.2s ease, border-color 0.2s ease, transform 0.15s ease;
    }

    .action-item:hover {
      background: var(--esync-navy-surface-hover);
      border-color: var(--esync-border-card);
    }

    .action-item:active {
      transform: scale(0.99);
    }

    .action-item-primary {
      background: linear-gradient(135deg, rgba(242, 140, 40, 0.22) 0%, rgba(255, 255, 255, 0.06) 100%);
      border: 1.5px solid var(--esync-orange-border);
      padding: var(--esync-space-4);
    }

    .action-item-primary:hover {
      background: linear-gradient(135deg, rgba(242, 140, 40, 0.3) 0%, rgba(255, 255, 255, 0.09) 100%);
      border-color: var(--esync-orange-500);
    }

    .action-icon-slot {
      width: 40px;
      height: 40px;
      min-width: 40px;
      border-radius: var(--esync-radius-control);
      background: var(--esync-orange-soft);
      color: var(--esync-orange-500);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 22px;
      flex-shrink: 0;
    }

    .action-icon-slot.primary-slot {
      background: var(--esync-orange-500);
      color: var(--esync-text-on-orange);
    }

    .action-copy {
      flex: 1;
      min-width: 0;
    }

    .action-eyebrow {
      display: block;
      font-size: 10.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #ffbe7b;
      margin-bottom: 2px;
    }

    .action-copy h3 {
      margin: 0;
      color: var(--esync-text-primary);
      font-size: 14.5px;
      font-weight: 700;
    }

    .action-copy p {
      margin: var(--esync-space-1) 0 0 0;
      color: var(--esync-text-secondary);
      font-size: 12px;
      line-height: 1.35;
    }

    .card-chevron {
      font-size: 20px;
      color: var(--esync-text-secondary);
      flex-shrink: 0;
    }

    .signout-footer {
      display: flex;
      justify-content: center;
      padding-top: var(--esync-space-2);
      border-top: 1px solid var(--esync-border-subtle);
    }

    .signout-btn {
      --color: var(--esync-text-secondary);
      --color-hover: var(--esync-danger);
      --border-radius: var(--esync-radius-pill);
      --padding-start: 16px;
      --padding-end: 16px;
      font-size: 13px;
      font-weight: 600;
      min-height: var(--esync-touch-min);
      text-transform: none;
      margin: 0;
    }
  `]
})
export class AdminDashboardPage implements OnInit, ViewWillLeave {
  user: SafeUser | null = null;

  constructor(
    private authService: AuthService,
    private router: Router,
    private toastCtrl: ToastController
  ) {
    addIcons({
      checkmarkDoneCircleOutline,
      chevronForwardOutline,
      logOutOutline,
      peopleOutline,
      personOutline,
      qrCodeOutline,
      shieldCheckmarkOutline,
      statsChartOutline
    });
  }

  ngOnInit(): void {
    this.user = this.authService.currentUserValue;
    if (!this.user || this.user.role !== 'admin') {
      this.router.navigate(['/home']);
    }
  }

  ionViewWillLeave(): void {
    (document.activeElement as HTMLElement)?.blur();
  }

  async onActionTap(actionTitle: string): Promise<void> {
    const toast = await this.toastCtrl.create({
      message: `${actionTitle} module ready for wiring.`,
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
