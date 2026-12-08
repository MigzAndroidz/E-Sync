import { ChangeDetectorRef, Component, ElementRef, OnDestroy, OnInit, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import QRCode from 'qrcode';
import {
  IonBadge,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonModal,
  IonRippleEffect,
  IonTitle,
  IonToolbar,
  ToastController,
  ViewWillEnter,
  ViewWillLeave
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  addCircleOutline,
  alertCircleOutline,
  calendarOutline,
  cameraOutline,
  checkmarkCircleOutline,
  chevronForwardOutline,
  closeCircleOutline,
  closeOutline,
  cloudOfflineOutline,
  locationOutline,
  logOutOutline,
  personOutline,
  qrCodeOutline,
  schoolOutline,
  searchOutline,
  shieldCheckmarkOutline,
  timeOutline,
  trashOutline,
  trophyOutline,
  wifiOutline
} from 'ionicons/icons';
import { AuthService, SafeUser } from '../../services/auth';
import {
  EventRegistration,
  EventService,
  ITlympicsEvent,
  StudentScheduleItem
} from '../../services/event.service';
import { compressImageFileToDataUrl } from '../../utils/image-compress.util';

@Component({
  selector: 'app-student-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IonBadge,
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonModal,
    IonRippleEffect,
    IonTitle,
    IonToolbar
  ],
  template: `
    <ion-content class="dashboard-content">
      <div class="dashboard-wrapper ion-safe-area-top">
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

          <!-- Student Profile Card with Avatar Upload -->
          <section class="profile-card" aria-label="Participant profile">
            <div class="profile-info">
              <div class="esync-avatar-wrap">
                <button
                  type="button"
                  class="esync-avatar-btn"
                  aria-label="Upload profile picture"
                  (click)="triggerAvatarPicker()">
                  @if (user?.avatarUrl) {
                    <img [src]="user.avatarUrl" alt="Student profile photo" class="esync-avatar-img" />
                  } @else {
                    <ion-icon name="person-outline" aria-hidden="true"></ion-icon>
                  }
                  <span class="esync-avatar-cam" aria-hidden="true">
                    <ion-icon name="camera-outline"></ion-icon>
                  </span>
                </button>
                <input
                  #avatarFileInput
                  type="file"
                  accept="image/*"
                  class="esync-hidden-file"
                  (change)="onAvatarSelected($event)" />
              </div>

              <div class="profile-text">
                <h2>{{ user?.firstName }} {{ user?.lastName }}</h2>
                <p>{{ user?.email }}@if (user?.studentNumber) { • {{ user.studentNumber }} }</p>
                <div class="esync-avatar-actions">
                  <button type="button" class="esync-photo-action-btn" (click)="triggerAvatarPicker()">
                    {{ user?.avatarUrl ? 'Change Photo' : 'Upload Photo' }}
                  </button>
                  @if (user?.avatarUrl) {
                    <button type="button" class="esync-photo-action-btn danger" (click)="removeAvatar()">
                      Remove
                    </button>
                  }
                </div>
              </div>
            </div>
            <div class="reg-status">
              <ion-icon name="shield-checkmark-outline" aria-hidden="true"></ion-icon>
              <span>Registration Status: <strong>Verified</strong></span>
            </div>
          </section>

          <!-- Hero Card: Participant Pass with Real Scannable QR Code -->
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
                  <p class="badge-id-text">Badge ID: <strong>{{ badgeId }}</strong></p>
                </div>
              </div>
              <ion-icon
                name="chevron-forward-outline"
                class="card-chevron"
                [class.rotated]="isQrExpanded"
                aria-hidden="true">
              </ion-icon>
            </div>

            <div class="qr-slot-placeholder" [class.expanded]="isQrExpanded">
              <div class="qr-frame">
                @if (qrCodeDataUrl) {
                  <img
                    [src]="qrCodeDataUrl"
                    [alt]="'Scannable QR Code for Badge ' + badgeId"
                    class="qr-code-img" />
                } @else {
                  <ion-icon name="qr-code-outline" class="qr-placeholder-icon" aria-hidden="true"></ion-icon>
                }
              </div>
              <div class="qr-slot-meta">
                <span class="qr-slot-title">
                  {{ isQrExpanded ? 'Scan at Gate Check-in' : 'Live Scannable Pass' }}
                </span>
                <span class="qr-slot-sub">ID: {{ badgeId }}</span>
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
            <!-- My Events (Live from EventService) -->
            <section class="feature-card" aria-label="My Registered Events">
              <div class="card-header-row">
                <div class="card-title-wrap">
                  <div class="card-icon" aria-hidden="true">
                    <ion-icon name="trophy-outline"></ion-icon>
                  </div>
                  <div>
                    <h4>My Events</h4>
                    <span class="schedule-subtitle">
                      {{ scheduleItems.length }} active {{ scheduleItems.length === 1 ? 'registration' : 'registrations' }}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  class="register-events-cta"
                  (click)="openRegisterModal()">
                  <ion-icon name="add-circle-outline" aria-hidden="true"></ion-icon>
                  <span>+ Register for Events</span>
                </button>
              </div>

              @if (scheduleItems.length === 0) {
                <div class="esync-empty-state">
                  <ion-icon name="trophy-outline" class="empty-icon" aria-hidden="true"></ion-icon>
                  <p class="empty-copy">You haven't registered for any events yet</p>
                  <button
                    type="button"
                    class="empty-cta-btn"
                    (click)="openRegisterModal()">
                    + Register for Events
                  </button>
                </div>
              } @else {
                <div class="events-list">
                  @for (item of scheduleItems; track item.registration.id) {
                    <div class="event-chip-row">
                      <div class="event-row-info">
                        <span class="event-name">{{ item.event.title }}</span>
                        <span class="event-sub-meta">{{ item.event.category }} • {{ formatDateLabel(item.event.date) }}</span>
                      </div>
                      <ion-badge
                        class="esync-status-badge"
                        [class.status-checked]="item.registration.status === 'Checked-in'"
                        [class.status-registered]="item.registration.status === 'Registered'">
                        {{ item.registration.status }}
                      </ion-badge>
                    </div>
                  }
                </div>
              }
            </section>

            <!-- Event Schedule (Dynamic from registered events; opens full timetable modal) -->
            <button
              type="button"
              class="feature-card tappable-card ion-activatable"
              (click)="openScheduleModal()">
              <ion-ripple-effect></ion-ripple-effect>
              <div class="card-header-row">
                <div class="card-title-wrap">
                  <div class="card-icon" aria-hidden="true">
                    <ion-icon name="calendar-outline"></ion-icon>
                  </div>
                  <div>
                    <h4>Event Schedule</h4>
                    <span class="schedule-subtitle">
                      @if (scheduleItems.length > 0) {
                        Next: {{ scheduleItems[0].event.title }}
                      } @else {
                        Personal ITlympics Timetable
                      }
                    </span>
                  </div>
                </div>
                <ion-icon name="chevron-forward-outline" class="card-chevron" aria-hidden="true"></ion-icon>
              </div>

              @if (scheduleItems.length === 0) {
                <p class="schedule-empty-note">
                  Register for an event to view your dates, times, and venues here.
                </p>
              } @else {
                @if (hasAnyScheduleConflict) {
                  <div class="esync-conflict-banner">
                    <ion-icon name="alert-circle-outline" aria-hidden="true"></ion-icon>
                    <span>Schedule overlap detected — tap to review timetable</span>
                  </div>
                }
                <div class="esync-meta-grid">
                  <div class="esync-meta-row">
                    <ion-icon name="calendar-outline" aria-hidden="true"></ion-icon>
                    <span class="esync-meta-label">Date:</span>
                    <span class="esync-meta-value">{{ formatDateLabel(scheduleItems[0].event.date) }}</span>
                  </div>
                  <div class="esync-meta-row">
                    <ion-icon name="time-outline" aria-hidden="true"></ion-icon>
                    <span class="esync-meta-label">Time:</span>
                    <span class="esync-meta-value">{{ scheduleItems[0].event.time }}</span>
                  </div>
                  <div class="esync-meta-row">
                    <ion-icon name="location-outline" aria-hidden="true"></ion-icon>
                    <span class="esync-meta-label">Venue:</span>
                    <span class="esync-meta-value">{{ scheduleItems[0].event.venue }}</span>
                  </div>
                </div>
              }
            </button>
          </div>

          <!-- Sign Out Action -->
          <ion-button expand="block" fill="outline" class="signout-btn" (click)="onLogout()">
            <ion-icon slot="start" name="log-out-outline" aria-hidden="true"></ion-icon>
            Sign Out of E-Sync
          </ion-button>

        </div>
      </div>

      <!-- ================================================================ -->
      <!-- MODAL 1: SEARCHABLE 15+ OFFICIAL ITLYMPICS EVENTS CATALOG -->
      <!-- ================================================================ -->
      <ion-modal
        [isOpen]="isRegisterModalOpen"
        cssClass="esync-modal"
        (didDismiss)="closeRegisterModal()">
        <ng-template>
          <ion-header>
            <ion-toolbar class="esync-modal-toolbar">
              <ion-title>ITlympics Events ({{ availableEvents.length }})</ion-title>
              <ion-buttons slot="end">
                <ion-button (click)="closeRegisterModal()" aria-label="Close event registration modal">
                  <ion-icon slot="icon-only" name="close-outline"></ion-icon>
                </ion-button>
              </ion-buttons>
            </ion-toolbar>
          </ion-header>

          <ion-content class="esync-modal-content">
            <div class="esync-modal-body">
              <!-- Search & Category Filter -->
              <div class="esync-modal-card">
                <div class="catalog-search-box">
                  <ion-icon name="search-outline" aria-hidden="true"></ion-icon>
                  <input
                    type="text"
                    class="catalog-search-input"
                    [(ngModel)]="eventSearchQuery"
                    placeholder="Search events, venues, or categories..." />
                </div>
                <div class="category-filter-row">
                  @for (cat of eventCategories; track cat) {
                    <button
                      type="button"
                      class="filter-chip-btn"
                      [class.active]="selectedCategory === cat"
                      (click)="selectedCategory = cat">
                      {{ cat }}
                    </button>
                  }
                </div>
              </div>

              @if (filteredEvents.length === 0) {
                <div class="esync-empty-state">
                  <p class="empty-copy">No events match "{{ eventSearchQuery }}".</p>
                </div>
              }

              @for (evt of filteredEvents; track evt.id) {
                <div class="esync-modal-card">
                  <div class="esync-modal-card-top">
                    <div>
                      <span class="esync-category-chip">{{ evt.category }}</span>
                      <h3 class="esync-modal-event-title">{{ evt.title }}</h3>
                    </div>
                    <span
                      class="esync-slots-pill"
                      [class.slots-low]="getRemainingSlots(evt.id) <= 5">
                      {{ getRemainingSlots(evt.id) }} / {{ evt.capacity }} slots left
                    </span>
                  </div>

                  @if (evt.description) {
                    <p class="event-desc">{{ evt.description }}</p>
                  }

                  <div class="esync-meta-grid">
                    <div class="esync-meta-row">
                      <ion-icon name="calendar-outline" aria-hidden="true"></ion-icon>
                      <span class="esync-meta-value">{{ formatDateLabel(evt.date) }}</span>
                    </div>
                    <div class="esync-meta-row">
                      <ion-icon name="time-outline" aria-hidden="true"></ion-icon>
                      <span class="esync-meta-value">{{ evt.time }}</span>
                    </div>
                    <div class="esync-meta-row">
                      <ion-icon name="location-outline" aria-hidden="true"></ion-icon>
                      <span class="esync-meta-value">{{ evt.venue }}</span>
                    </div>
                  </div>

                  <div class="modal-card-actions">
                    @if (isRegisteredFor(evt.id)) {
                      <button
                        type="button"
                        class="modal-action-btn cancel-btn"
                        [disabled]="getRegistrationStatus(evt.id) === 'Checked-in'"
                        (click)="onToggleRegistration(evt)">
                        <ion-icon name="close-circle-outline" aria-hidden="true"></ion-icon>
                        <span>
                          {{
                            getRegistrationStatus(evt.id) === 'Checked-in'
                              ? 'Checked-in (Locked)'
                              : 'Cancel Registration'
                          }}
                        </span>
                      </button>
                    } @else {
                      <button
                        type="button"
                        class="modal-action-btn register-btn"
                        [disabled]="getRemainingSlots(evt.id) <= 0"
                        (click)="onToggleRegistration(evt)">
                        <ion-icon name="checkmark-circle-outline" aria-hidden="true"></ion-icon>
                        <span>
                          {{ getRemainingSlots(evt.id) <= 0 ? 'Event Full' : 'Register' }}
                        </span>
                      </button>
                    }
                  </div>
                </div>
              }
            </div>
          </ion-content>
        </ng-template>
      </ion-modal>

      <!-- ================================================================ -->
      <!-- MODAL 2: CHRONOLOGICAL EVENT SCHEDULE TIMETABLE -->
      <!-- ================================================================ -->
      <ion-modal
        [isOpen]="isScheduleModalOpen"
        cssClass="esync-modal"
        (didDismiss)="closeScheduleModal()">
        <ng-template>
          <ion-header>
            <ion-toolbar class="esync-modal-toolbar">
              <ion-title>My Event Schedule</ion-title>
              <ion-buttons slot="end">
                <ion-button (click)="closeScheduleModal()" aria-label="Close schedule modal">
                  <ion-icon slot="icon-only" name="close-outline"></ion-icon>
                </ion-button>
              </ion-buttons>
            </ion-toolbar>
          </ion-header>

          <ion-content class="esync-modal-content">
            <div class="esync-modal-body">
              @if (scheduleItems.length === 0) {
                <div class="esync-empty-state">
                  <ion-icon name="calendar-outline" class="empty-icon" aria-hidden="true"></ion-icon>
                  <p class="empty-copy">You haven't registered for any events yet</p>
                  <button
                    type="button"
                    class="empty-cta-btn"
                    (click)="closeScheduleModal(); openRegisterModal()">
                    + Register for Events
                  </button>
                </div>
              } @else {
                <p class="esync-modal-lead">
                  Chronological timetable of your registered ITlympics events.
                </p>

                @for (item of scheduleItems; track item.registration.id) {
                  <div class="esync-modal-card" [class.conflict-card]="item.hasConflict">
                    <div class="esync-modal-card-top">
                      <div>
                        <span class="esync-category-chip">{{ item.event.category }}</span>
                        <h3 class="esync-modal-event-title">{{ item.event.title }}</h3>
                      </div>
                      <ion-badge
                        class="esync-status-badge"
                        [class.status-checked]="item.registration.status === 'Checked-in'"
                        [class.status-registered]="item.registration.status === 'Registered'">
                        {{ item.registration.status }}
                      </ion-badge>
                    </div>

                    <div class="esync-meta-grid">
                      <div class="esync-meta-row">
                        <ion-icon name="calendar-outline" aria-hidden="true"></ion-icon>
                        <span class="esync-meta-label">Date:</span>
                        <span class="esync-meta-value">{{ formatDateLabel(item.event.date) }}</span>
                      </div>
                      <div class="esync-meta-row">
                        <ion-icon name="time-outline" aria-hidden="true"></ion-icon>
                        <span class="esync-meta-label">Time:</span>
                        <span class="esync-meta-value">{{ item.event.time }}</span>
                      </div>
                      <div class="esync-meta-row">
                        <ion-icon name="location-outline" aria-hidden="true"></ion-icon>
                        <span class="esync-meta-label">Venue:</span>
                        <span class="esync-meta-value">{{ item.event.venue }}</span>
                      </div>
                    </div>

                    @if (item.hasConflict) {
                      <div class="esync-conflict-banner">
                        <ion-icon name="alert-circle-outline" aria-hidden="true"></ion-icon>
                        <span>Time conflict with: {{ item.conflictWithTitles.join(', ') }}</span>
                      </div>
                    }
                  </div>
                }
              }
            </div>
          </ion-content>
        </ng-template>
      </ion-modal>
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
      min-height: 28px;
    }

    .student-pill {
      background: var(--esync-info-soft);
      color: #7dd3fc;
      border: 1px solid rgba(56, 189, 248, 0.38);
      text-transform: uppercase;
    }

    .sync-pill.online {
      background: var(--esync-success-soft);
      border: 1px solid rgba(74, 222, 128, 0.4);
      color: #86efac;
    }

    .sync-pill.offline {
      background: var(--esync-warning-soft);
      border: 1px solid var(--esync-orange-border);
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
      align-items: flex-start;
      gap: var(--esync-space-3);
      margin-bottom: var(--esync-space-3);
    }

    .profile-text {
      min-width: 0;
      flex: 1;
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
    }

    .qr-slot-placeholder.expanded {
      flex-direction: column;
      text-align: center;
      padding: var(--esync-space-5) var(--esync-space-4);
      background: rgba(11, 25, 48, 0.9);
      border-style: solid;
    }

    .qr-frame {
      width: 68px;
      height: 68px;
      min-width: 68px;
      padding: 4px;
      border-radius: var(--esync-radius-control);
      background: #ffffff;
      color: var(--esync-navy-950);
      display: flex;
      align-items: center;
      justify-content: center;
      box-sizing: border-box;
    }

    .qr-slot-placeholder.expanded .qr-frame {
      width: 180px;
      height: 180px;
      padding: 8px;
    }

    .qr-code-img {
      width: 100%;
      height: 100%;
      display: block;
      object-fit: contain;
    }

    .qr-placeholder-icon {
      font-size: 40px;
      color: var(--esync-navy-950);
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
    }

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
      text-align: left;
      background: var(--esync-navy-surface);
      border: 1px solid var(--esync-border-subtle);
      border-radius: var(--esync-radius-inner);
      padding: var(--esync-space-4);
      display: flex;
      flex-direction: column;
      gap: var(--esync-space-3);
    }

    .tappable-card {
      cursor: pointer;
    }

    .tappable-card:hover {
      background: var(--esync-navy-surface-hover);
      border-color: var(--esync-border-card);
    }

    .card-header-row {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--esync-space-2);
      flex-wrap: wrap;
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

    .register-events-cta {
      min-height: var(--esync-touch-min);
      padding: 0 var(--esync-space-3);
      border-radius: var(--esync-radius-pill);
      border: 1px solid var(--esync-orange-500);
      background: var(--esync-orange-500);
      color: var(--esync-text-on-orange);
      font-size: 12.5px;
      font-weight: 700;
      display: inline-flex;
      align-items: center;
      gap: var(--esync-space-1);
      cursor: pointer;
    }

    .empty-icon {
      font-size: 28px;
      color: var(--esync-orange-500);
    }

    .empty-copy {
      margin: 0;
      font-weight: 600;
      color: var(--esync-text-secondary);
    }

    .empty-cta-btn {
      min-height: var(--esync-touch-min);
      padding: 0 var(--esync-space-4);
      border-radius: var(--esync-radius-pill);
      border: 1.5px solid var(--esync-orange-500);
      background: var(--esync-orange-soft);
      color: #ffbe7b;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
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

    .event-row-info {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }

    .event-name {
      color: var(--esync-text-primary);
      font-size: 13.5px;
      font-weight: 600;
    }

    .event-sub-meta {
      color: var(--esync-text-muted);
      font-size: 11.5px;
      margin-top: 2px;
    }

    .schedule-empty-note {
      margin: 0;
      font-size: 13px;
      color: var(--esync-text-secondary);
    }

    .catalog-search-box {
      display: flex;
      align-items: center;
      gap: var(--esync-space-2);
      padding: 0 var(--esync-space-3);
      min-height: var(--esync-touch-min);
      border-radius: var(--esync-radius-control);
      background: rgba(11, 25, 48, 0.85);
      border: 1px solid var(--esync-border-card);
      color: var(--esync-orange-500);
    }

    .catalog-search-input {
      flex: 1;
      border: none;
      background: transparent;
      color: var(--esync-text-primary);
      font-size: 14px;
      outline: none;
    }

    .category-filter-row {
      display: flex;
      gap: var(--esync-space-2);
      overflow-x: auto;
      padding-bottom: 2px;
    }

    .filter-chip-btn {
      min-height: 34px;
      padding: 4px var(--esync-space-3);
      border-radius: var(--esync-radius-pill);
      border: 1px solid var(--esync-border-subtle);
      background: rgba(255, 255, 255, 0.06);
      color: var(--esync-text-secondary);
      font-size: 12px;
      font-weight: 600;
      white-space: nowrap;
      cursor: pointer;
    }

    .filter-chip-btn.active {
      background: var(--esync-orange-500);
      border-color: var(--esync-orange-500);
      color: var(--esync-text-on-orange);
      font-weight: 700;
    }

    .event-desc {
      margin: 0;
      font-size: 12.5px;
      line-height: 1.4;
      color: var(--esync-text-secondary);
    }

    .modal-card-actions {
      padding-top: var(--esync-space-2);
    }

    .modal-action-btn {
      width: 100%;
      min-height: var(--esync-touch-min);
      border-radius: var(--esync-radius-pill);
      font-size: 14px;
      font-weight: 700;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: var(--esync-space-2);
      cursor: pointer;
    }

    .register-btn {
      background: var(--esync-orange-500);
      border: 1px solid var(--esync-orange-500);
      color: var(--esync-text-on-orange);
    }

    .cancel-btn {
      background: rgba(255, 117, 137, 0.14);
      border: 1px solid var(--esync-danger-border);
      color: #ffb3bf;
    }

    .modal-action-btn[disabled] {
      opacity: 0.55;
      cursor: not-allowed;
    }

    .conflict-card {
      border-color: var(--esync-danger-border);
    }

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
export class StudentDashboardPage implements OnInit, OnDestroy, ViewWillEnter, ViewWillLeave {
  private authService = inject(AuthService);
  private eventService = inject(EventService);
  private router = inject(Router);
  private toastCtrl = inject(ToastController);
  private cdr = inject(ChangeDetectorRef);

  @ViewChild('avatarFileInput') avatarFileInput?: ElementRef<HTMLInputElement>;

  user: SafeUser | null = null;
  isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  isQrExpanded = false;
  qrCodeDataUrl = '';

  isRegisterModalOpen = false;
  isScheduleModalOpen = false;

  eventSearchQuery = '';
  selectedCategory = 'All';

  availableEvents: ITlympicsEvent[] = [];
  myRegistrations: EventRegistration[] = [];
  scheduleItems: StudentScheduleItem[] = [];

  private readonly subs = new Subscription();

  private readonly handleOnline = () => {
    this.isOnline = true;
    this.cdr.markForCheck();
  };

  private readonly handleOffline = () => {
    this.isOnline = false;
    this.cdr.markForCheck();
  };

  constructor() {
    addIcons({
      addCircleOutline,
      alertCircleOutline,
      calendarOutline,
      cameraOutline,
      checkmarkCircleOutline,
      chevronForwardOutline,
      closeCircleOutline,
      closeOutline,
      cloudOfflineOutline,
      locationOutline,
      logOutOutline,
      personOutline,
      qrCodeOutline,
      schoolOutline,
      searchOutline,
      shieldCheckmarkOutline,
      timeOutline,
      trashOutline,
      trophyOutline,
      wifiOutline
    });
  }

  get badgeId(): string {
    return this.user?.id || 'VITS-2026';
  }

  get eventCategories(): string[] {
    const set = new Set(this.availableEvents.map((e) => e.category));
    return ['All', ...Array.from(set)];
  }

  get filteredEvents(): ITlympicsEvent[] {
    const q = this.eventSearchQuery.trim().toLowerCase();
    return this.availableEvents.filter((evt) => {
      if (this.selectedCategory !== 'All' && evt.category !== this.selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        evt.title.toLowerCase().includes(q) ||
        evt.category.toLowerCase().includes(q) ||
        evt.venue.toLowerCase().includes(q) ||
        evt.description.toLowerCase().includes(q)
      );
    });
  }

  get hasAnyScheduleConflict(): boolean {
    return this.scheduleItems.some((item) => item.hasConflict);
  }

  ngOnInit(): void {
    this.hydrateUserAndSync();

    this.subs.add(
      this.authService.currentUser$.subscribe((user) => {
        if (user) {
          this.user = user;
          void this.generateQrCode();
          this.cdr.markForCheck();
        }
      })
    );

    this.subs.add(
      this.eventService.events$.subscribe((events) => {
        this.availableEvents = events;
        this.refreshStudentSchedule();
      })
    );

    this.subs.add(
      this.eventService.registrations$.subscribe(() => {
        this.refreshStudentSchedule();
      })
    );

    if (typeof window !== 'undefined') {
      this.isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
      window.addEventListener('online', this.handleOnline);
      window.addEventListener('offline', this.handleOffline);
    }
  }

  ionViewWillEnter(): void {
    this.hydrateUserAndSync();
  }

  ionViewWillLeave(): void {
    (document.activeElement as HTMLElement)?.blur();
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', this.handleOnline);
      window.removeEventListener('offline', this.handleOffline);
    }
  }

  private hydrateUserAndSync(): void {
    this.user = this.authService.restoreSession() ?? this.authService.currentUserValue;
    if (!this.user) {
      this.router.navigateByUrl('/home');
      return;
    }
    void this.generateQrCode();
    this.refreshStudentSchedule();
  }

  async generateQrCode(): Promise<void> {
    try {
      this.qrCodeDataUrl = await QRCode.toDataURL(this.badgeId, {
        width: 220,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: {
          dark: '#0B1930',
          light: '#FFFFFF'
        }
      });
      this.cdr.markForCheck();
    } catch {
      this.qrCodeDataUrl = '';
    }
  }

  triggerAvatarPicker(): void {
    this.avatarFileInput?.nativeElement?.click();
  }

  async onAvatarSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || !this.user) return;

    try {
      const dataUrl = await compressImageFileToDataUrl(file, 256, 0.82);
      const updated = this.authService.updateUserAvatar(dataUrl);
      if (updated) {
        this.user = updated;
        this.eventService.syncStudentAvatar(updated.id, dataUrl);
        this.cdr.markForCheck();
        await this.presentToast('Profile photo updated across session and rosters.', 'success');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to upload photo.';
      await this.presentToast(message, 'warning');
    }
  }

  async removeAvatar(): Promise<void> {
    if (!this.user) return;
    const updated = this.authService.updateUserAvatar(undefined);
    if (updated) {
      this.user = updated;
      this.eventService.syncStudentAvatar(updated.id, undefined);
      this.cdr.markForCheck();
      await this.presentToast('Profile photo reset to default icon.', 'warning');
    }
  }

  private refreshStudentSchedule(): void {
    if (!this.user) {
      this.myRegistrations = [];
      this.scheduleItems = [];
      return;
    }
    this.myRegistrations = this.eventService.getRegistrationsForStudent(this.user.id);
    this.scheduleItems = this.eventService.buildStudentSchedule(this.user.id);
    this.cdr.markForCheck();
  }

  toggleQrCode(): void {
    this.isQrExpanded = !this.isQrExpanded;
  }

  onShowQrClick(event: Event): void {
    event.stopPropagation();
    this.toggleQrCode();
  }

  openRegisterModal(): void {
    this.isRegisterModalOpen = true;
  }

  closeRegisterModal(): void {
    this.isRegisterModalOpen = false;
  }

  openScheduleModal(): void {
    this.isScheduleModalOpen = true;
  }

  closeScheduleModal(): void {
    this.isScheduleModalOpen = false;
  }

  isRegisteredFor(eventId: string): boolean {
    return this.user ? this.eventService.isStudentRegistered(this.user.id, eventId) : false;
  }

  getRegistrationStatus(eventId: string): 'Registered' | 'Checked-in' | null {
    const match = this.myRegistrations.find((r) => r.eventId === eventId);
    return match ? match.status : null;
  }

  getRemainingSlots(eventId: string): number {
    return this.eventService.getRemainingSlots(eventId);
  }

  async onToggleRegistration(evt: ITlympicsEvent): Promise<void> {
    if (!this.user) return;
    const result = this.isRegisteredFor(evt.id)
      ? this.eventService.cancelRegistration(this.user.id, evt.id)
      : this.eventService.registerStudent(this.user, evt.id);

    await this.presentToast(result.message, result.ok ? 'success' : 'warning');
  }

  formatDateLabel(isoDate: string): string {
    const parsed = new Date(`${isoDate}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) return isoDate;
    return parsed.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  }

  onImgError(event: Event): void {
    const img = event.target as HTMLImageElement | null;
    if (img) {
      img.src = 'assets/logo.jpg';
    }
  }

  async onLogout(): Promise<void> {
    (document.activeElement as HTMLElement)?.blur();
    this.authService.logout().subscribe(async (res) => {
      await this.presentToast(res.message, 'warning');
      await this.router.navigateByUrl('/home');
    });
  }

  private async presentToast(
    message: string,
    color: 'success' | 'warning'
  ): Promise<void> {
    const toast = await this.toastCtrl.create({
      message,
      duration: 2100,
      position: 'top',
      color
    });
    await toast.present();
  }
}
