import { ChangeDetectorRef, Component, ElementRef, OnDestroy, OnInit, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import jsQR from 'jsqr';
import {
  AlertController,
  IonBadge,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonModal,
  IonProgressBar,
  IonRippleEffect,
  IonTitle,
  IonToolbar,
  ToastController,
  ViewWillEnter,
  ViewWillLeave
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  addOutline,
  cameraOutline,
  checkmarkDoneCircleOutline,
  chevronForwardOutline,
  closeOutline,
  createOutline,
  logOutOutline,
  peopleOutline,
  personAddOutline,
  personOutline,
  qrCodeOutline,
  scanOutline,
  shieldCheckmarkOutline,
  statsChartOutline,
  stopCircleOutline,
  trashOutline,
  videocamOutline
} from 'ionicons/icons';
import { AuthService, SafeUser } from '../../services/auth';
import {
  AdminSummaryMetrics,
  EventAnalyticsItem,
  EventRegistration,
  EventService,
  ITlympicsEvent,
  RegistrationStatus
} from '../../services/event.service';
import { compressImageFileToDataUrl } from '../../utils/image-compress.util';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    IonBadge,
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonModal,
    IonProgressBar,
    IonRippleEffect,
    IonTitle,
    IonToolbar
  ],
  template: `
    <ion-content class="dashboard-content">
      <div class="dashboard-wrapper ion-safe-area-top">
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

          <!-- Admin Profile Card with Avatar Upload -->
          <section class="profile-card" aria-label="Administrator profile">
            <div class="profile-info">
              <div class="esync-avatar-wrap">
                <button
                  type="button"
                  class="esync-avatar-btn"
                  aria-label="Upload admin profile picture"
                  (click)="triggerAvatarPicker()">
                  @if (user?.avatarUrl) {
                    <img [src]="user.avatarUrl" alt="Admin profile photo" class="esync-avatar-img" />
                  } @else {
                    <ion-icon name="person-outline" aria-hidden="true"></ion-icon>
                  }
                  <span class="esync-avatar-cam" aria-hidden="true">
                    <ion-icon name="camera-outline"></ion-icon>
                  </span>
                </button>
                <input
                  #adminAvatarInput
                  type="file"
                  accept="image/*"
                  class="esync-hidden-file"
                  (change)="onAvatarSelected($event)" />
              </div>

              <div class="profile-text">
                <h2>{{ user?.firstName }} {{ user?.lastName }}</h2>
                <p>{{ user?.email }}</p>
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
            <div class="admin-privilege">
              <ion-icon name="checkmark-done-circle-outline" aria-hidden="true"></ion-icon>
              <span>Full System Governance &amp; Participant Management Active</span>
            </div>
          </section>

          <!-- Live Summary Counters from EventService -->
          <section class="stats-grid" aria-label="Live event summary statistics">
            <div class="stat-card">
              <span class="stat-val">{{ metrics.registeredStudentsCount }}</span>
              <span class="stat-lbl">Registered Students</span>
            </div>
            <div class="stat-card">
              <span class="stat-val">{{ metrics.activeEventsCount }}</span>
              <span class="stat-lbl">Active Events</span>
            </div>
            <div class="stat-card">
              <span class="stat-val">{{ metrics.checkedInTodayCount }}</span>
              <span class="stat-lbl">Checked-in Today</span>
            </div>
          </section>

          <!-- Action Items -->
          <div class="action-list">
            <button
              type="button"
              class="action-item action-item-primary ion-activatable"
              (click)="openScannerModal()">
              <ion-ripple-effect></ion-ripple-effect>
              <div class="action-icon-slot primary-slot" aria-hidden="true">
                <ion-icon name="qr-code-outline"></ion-icon>
              </div>
              <div class="action-copy">
                <span class="action-eyebrow">Camera + Manual Gate Check-in</span>
                <h3>Scan QR / Check-in</h3>
                <p>Scan participant QR passes or enter Badge ID</p>
              </div>
              <ion-icon name="chevron-forward-outline" class="card-chevron" aria-hidden="true"></ion-icon>
            </button>

            <button
              type="button"
              class="action-item ion-activatable"
              (click)="openRosterModal()">
              <ion-ripple-effect></ion-ripple-effect>
              <div class="action-icon-slot" aria-hidden="true">
                <ion-icon name="people-outline"></ion-icon>
              </div>
              <div class="action-copy">
                <h3>Manage Events &amp; Rosters</h3>
                <p>Full CRUD for all {{ metrics.activeEventsCount }} events and participant rosters</p>
              </div>
              <ion-icon name="chevron-forward-outline" class="card-chevron" aria-hidden="true"></ion-icon>
            </button>

            <button
              type="button"
              class="action-item ion-activatable"
              (click)="openAnalyticsModal()">
              <ion-ripple-effect></ion-ripple-effect>
              <div class="action-icon-slot" aria-hidden="true">
                <ion-icon name="stats-chart-outline"></ion-icon>
              </div>
              <div class="action-copy">
                <h3>Registration Analytics</h3>
                <p>Real-time signups, check-in rates, and capacity bars</p>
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

      <!-- ================================================================ -->
      <!-- MODAL 1: LIVE CAMERA + MANUAL QR CHECK-IN SCANNER -->
      <!-- ================================================================ -->
      <ion-modal
        [isOpen]="isScannerModalOpen"
        cssClass="esync-modal"
        (didDismiss)="closeScannerModal()">
        <ng-template>
          <ion-header>
            <ion-toolbar class="esync-modal-toolbar">
              <ion-title>Scan QR / Check-in</ion-title>
              <ion-buttons slot="end">
                <ion-button (click)="closeScannerModal()" aria-label="Close check-in modal">
                  <ion-icon slot="icon-only" name="close-outline"></ion-icon>
                </ion-button>
              </ion-buttons>
            </ion-toolbar>
          </ion-header>

          <ion-content class="esync-modal-content">
            <div class="esync-modal-body">
              <!-- Live Camera QR Scanner Card -->
              <div class="esync-modal-card">
                <div class="roster-card-header">
                  <div>
                    <span class="action-eyebrow">Camera QR Scanner (jsQR)</span>
                    <h3 class="modal-subtitle">Scan Student Pass QR Code</h3>
                  </div>
                  @if (!isCameraActive) {
                    <button type="button" class="primary-pill-btn" (click)="startCameraScan()">
                      <ion-icon name="videocam-outline" aria-hidden="true"></ion-icon>
                      <span>Start Camera</span>
                    </button>
                  } @else {
                    <button type="button" class="row-action-btn remove-btn" (click)="stopCameraScan()">
                      <ion-icon name="stop-circle-outline" aria-hidden="true"></ion-icon>
                      <span>Stop</span>
                    </button>
                  }
                </div>

                @if (cameraError) {
                  <div class="esync-conflict-banner">
                    <span>{{ cameraError }}</span>
                  </div>
                }

                <div class="camera-viewport" [class.active]="isCameraActive">
                  <video #qrVideo class="camera-video" playsinline muted></video>
                  <canvas #qrCanvas class="esync-hidden-file"></canvas>
                  @if (!isCameraActive) {
                    <div class="camera-standby">
                      <ion-icon name="qr-code-outline" aria-hidden="true"></ion-icon>
                      <span>Tap "Start Camera" to scan a student's QR code</span>
                    </div>
                  }
                </div>
              </div>

              <!-- Manual Badge Lookup Fallback -->
              <div class="esync-modal-card">
                <label class="field-label" for="badgeScanInput">
                  Manual Badge ID / Student Number Lookup
                </label>
                <div class="scan-input-row">
                  <input
                    id="badgeScanInput"
                    type="text"
                    class="dark-input"
                    [(ngModel)]="badgeQuery"
                    (keyup.enter)="lookupBadge()"
                    placeholder="e.g. esync_stu_001 or 20-1234" />
                  <button type="button" class="primary-pill-btn" (click)="lookupBadge()">
                    <ion-icon name="scan-outline" aria-hidden="true"></ion-icon>
                    <span>Lookup</span>
                  </button>
                </div>

                @if (distinctBadges.length > 0) {
                  <div class="quick-badges-row">
                    <span class="quick-badges-label">Quick test badges:</span>
                    @for (badge of distinctBadges; track badge.badgeId) {
                      <button
                        type="button"
                        class="mini-chip-btn"
                        (click)="simulateBadgeScan(badge.badgeId)">
                        {{ badge.badgeId }} ({{ badge.studentName }})
                      </button>
                    }
                  </div>
                }
              </div>

              @if (hasSearchedBadge && scannedRegistrations.length === 0) {
                <div class="esync-empty-state">
                  <p class="empty-copy">
                    No event registrations found for Badge ID "{{ badgeQuery }}".
                  </p>
                </div>
              }

              @if (scannedRegistrations.length > 0) {
                <div class="esync-modal-card">
                  <div class="scan-student-header">
                    <div class="scan-identity-wrap">
                      <div class="esync-roster-avatar">
                        @if (scannedRegistrations[0].avatarUrl) {
                          <img
                            [src]="scannedRegistrations[0].avatarUrl"
                            alt="Student photo"
                            class="esync-avatar-img" />
                        } @else {
                          <ion-icon name="person-outline" aria-hidden="true"></ion-icon>
                        }
                      </div>
                      <div>
                        <span class="action-eyebrow">Participant Verified</span>
                        <h3 class="modal-subtitle">{{ scannedRegistrations[0].studentName }}</h3>
                        <span class="muted-meta">
                          Badge: {{ scannedRegistrations[0].badgeId }}
                          @if (scannedRegistrations[0].studentNumber) {
                            • ID: {{ scannedRegistrations[0].studentNumber }}
                          }
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      class="primary-pill-btn"
                      (click)="checkInAllScanned()">
                      Check In All
                    </button>
                  </div>

                  <div class="roster-rows">
                    @for (reg of scannedRegistrations; track reg.id) {
                      <div class="roster-row">
                        <div class="roster-row-info">
                          <strong>{{ getEventTitle(reg.eventId) }}</strong>
                          <span>{{ getEventTimeVenue(reg.eventId) }}</span>
                        </div>
                        <div class="roster-row-actions">
                          <ion-badge
                            class="esync-status-badge"
                            [class.status-checked]="reg.status === 'Checked-in'"
                            [class.status-registered]="reg.status === 'Registered'">
                            {{ reg.status }}
                          </ion-badge>
                          @if (reg.status !== 'Checked-in') {
                            <button
                              type="button"
                              class="row-action-btn check-btn"
                              (click)="markCheckedIn(reg)">
                              Check In
                            </button>
                          }
                        </div>
                      </div>
                    }
                  </div>
                </div>
              }
            </div>
          </ion-content>
        </ng-template>
      </ion-modal>

      <!-- ================================================================ -->
      <!-- MODAL 2: FULL CRUD FOR PARTICIPANT ROSTERS & EVENTS -->
      <!-- ================================================================ -->
      <ion-modal
        [isOpen]="isRosterModalOpen"
        cssClass="esync-modal"
        (didDismiss)="closeRosterModal()">
        <ng-template>
          <ion-header>
            <ion-toolbar class="esync-modal-toolbar">
              <ion-title>Manage Events &amp; Rosters</ion-title>
              <ion-buttons slot="end">
                <ion-button (click)="closeRosterModal()" aria-label="Close rosters modal">
                  <ion-icon slot="icon-only" name="close-outline"></ion-icon>
                </ion-button>
              </ion-buttons>
            </ion-toolbar>
          </ion-header>

          <ion-content class="esync-modal-content">
            <div class="esync-modal-body">
              <div class="modal-tab-track" role="tablist">
                <button
                  type="button"
                  role="tab"
                  [attr.aria-selected]="rosterModalTab === 'rosters'"
                  class="modal-tab-btn"
                  [class.active]="rosterModalTab === 'rosters'"
                  (click)="rosterModalTab = 'rosters'">
                  Participant Rosters ({{ allRegistrations.length }})
                </button>
                <button
                  type="button"
                  role="tab"
                  [attr.aria-selected]="rosterModalTab === 'events'"
                  class="modal-tab-btn"
                  [class.active]="rosterModalTab === 'events'"
                  (click)="rosterModalTab = 'events'">
                  Manage Events ({{ allEvents.length }})
                </button>
              </div>

              @if (rosterModalTab === 'rosters') {
                <!-- Manual Add / Edit Participant Registration Form -->
                <form [formGroup]="participantForm" (ngSubmit)="saveParticipant()" class="esync-modal-card">
                  <div class="roster-card-header">
                    <h3 class="modal-subtitle">
                      {{ editingRegistrationId ? 'Edit Participant Registration' : 'Add Participant Manually' }}
                    </h3>
                    <ion-icon name="person-add-outline" aria-hidden="true"></ion-icon>
                  </div>

                  <div class="filter-grid">
                    <div>
                      <label class="field-label" for="pName">Student Name</label>
                      <input id="pName" type="text" class="dark-input" formControlName="studentName" placeholder="Full Name" />
                    </div>
                    <div>
                      <label class="field-label" for="pId">Student / Badge ID</label>
                      <input id="pId" type="text" class="dark-input" formControlName="studentId" placeholder="esync_stu_001" />
                    </div>
                  </div>

                  <div class="filter-grid">
                    <div>
                      <label class="field-label" for="pNum">Student No.</label>
                      <input id="pNum" type="text" class="dark-input" formControlName="studentNumber" placeholder="20-xxxx" />
                    </div>
                    <div>
                      <label class="field-label" for="pStatus">Status</label>
                      <select id="pStatus" class="dark-input" formControlName="status">
                        <option value="Registered">Registered</option>
                        <option value="Checked-in">Checked-in</option>
                      </select>
                    </div>
                  </div>

                  <label class="field-label" for="pEvent">Event</label>
                  <select id="pEvent" class="dark-input" formControlName="eventId">
                    @for (evt of allEvents; track evt.id) {
                      <option [value]="evt.id">{{ evt.title }}</option>
                    }
                  </select>

                  <div class="roster-btn-bar">
                    <button type="submit" class="primary-pill-btn" [disabled]="participantForm.invalid">
                      <ion-icon name="add-outline" aria-hidden="true"></ion-icon>
                      <span>{{ editingRegistrationId ? 'Update Participant' : 'Add Participant' }}</span>
                    </button>
                    @if (editingRegistrationId) {
                      <button type="button" class="row-action-btn" (click)="cancelEditRegistration()">
                        Cancel Edit
                      </button>
                    }
                  </div>
                </form>

                <!-- Roster Filters -->
                <div class="esync-modal-card">
                  <label class="field-label" for="rosterSearch">Search Participant / Badge</label>
                  <input
                    id="rosterSearch"
                    type="text"
                    class="dark-input"
                    [(ngModel)]="rosterSearchQuery"
                    placeholder="Filter by name, badge ID, or student number..." />

                  <div class="filter-grid">
                    <div>
                      <label class="field-label" for="rosterEventFilter">Event</label>
                      <select id="rosterEventFilter" class="dark-input" [(ngModel)]="rosterEventFilter">
                        <option value="all">All Events</option>
                        @for (evt of allEvents; track evt.id) {
                          <option [value]="evt.id">{{ evt.title }}</option>
                        }
                      </select>
                    </div>
                    <div>
                      <label class="field-label" for="rosterStatusFilter">Status</label>
                      <select id="rosterStatusFilter" class="dark-input" [(ngModel)]="rosterStatusFilter">
                        <option value="all">All Statuses</option>
                        <option value="Registered">Registered</option>
                        <option value="Checked-in">Checked-in</option>
                      </select>
                    </div>
                  </div>
                </div>

                @if (filteredRegistrations.length === 0) {
                  <div class="esync-empty-state">
                    <p class="empty-copy">No participant registrations match the selected filters.</p>
                  </div>
                } @else {
                  @for (reg of filteredRegistrations; track reg.id) {
                    <div class="esync-modal-card">
                      <div class="roster-card-header">
                        <div class="scan-identity-wrap">
                          <div class="esync-roster-avatar">
                            @if (reg.avatarUrl) {
                              <img [src]="reg.avatarUrl" alt="Participant avatar" class="esync-avatar-img" />
                            } @else {
                              <ion-icon name="person-outline" aria-hidden="true"></ion-icon>
                            }
                          </div>
                          <div>
                            <h3 class="modal-subtitle">{{ reg.studentName }}</h3>
                            <span class="muted-meta">
                              Badge: {{ reg.badgeId }}@if (reg.studentNumber) { ({{ reg.studentNumber }}) } • {{ getEventTitle(reg.eventId) }}
                            </span>
                          </div>
                        </div>
                        <ion-badge
                          class="esync-status-badge"
                          [class.status-checked]="reg.status === 'Checked-in'"
                          [class.status-registered]="reg.status === 'Registered'">
                          {{ reg.status }}
                        </ion-badge>
                      </div>

                      <div class="roster-btn-bar">
                        <button
                          type="button"
                          class="row-action-btn check-btn"
                          (click)="toggleRegistrationStatus(reg)">
                          {{ reg.status === 'Checked-in' ? 'Revert' : 'Check In' }}
                        </button>
                        <button
                          type="button"
                          class="row-action-btn"
                          (click)="startEditRegistration(reg)">
                          <ion-icon name="create-outline" aria-hidden="true"></ion-icon>
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          class="row-action-btn remove-btn"
                          (click)="confirmRemoveRegistration(reg)">
                          <ion-icon name="trash-outline" aria-hidden="true"></ion-icon>
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>
                  }
                }
              }

              @if (rosterModalTab === 'events') {
                <!-- Create / Edit Event Form -->
                <form [formGroup]="eventForm" (ngSubmit)="saveEvent()" class="esync-modal-card">
                  <h3 class="modal-subtitle">
                    {{ editingEventId ? 'Edit ITlympics Event' : 'Create New ITlympics Event' }}
                  </h3>

                  <label class="field-label" for="evtTitle">Event Title</label>
                  <input id="evtTitle" type="text" class="dark-input" formControlName="title" placeholder="e.g. Cloud Architecture Sprint" />

                  <div class="filter-grid">
                    <div>
                      <label class="field-label" for="evtCategory">Category</label>
                      <input id="evtCategory" type="text" class="dark-input" formControlName="category" placeholder="Programming" />
                    </div>
                    <div>
                      <label class="field-label" for="evtCapacity">Capacity</label>
                      <input id="evtCapacity" type="number" class="dark-input" formControlName="capacity" min="1" />
                    </div>
                  </div>

                  <div class="filter-grid">
                    <div>
                      <label class="field-label" for="evtDate">Date</label>
                      <input id="evtDate" type="date" class="dark-input" formControlName="date" />
                    </div>
                    <div>
                      <label class="field-label" for="evtTime">Time</label>
                      <input id="evtTime" type="text" class="dark-input" formControlName="time" placeholder="09:00 AM - 12:00 PM" />
                    </div>
                  </div>

                  <label class="field-label" for="evtVenue">Venue</label>
                  <input id="evtVenue" type="text" class="dark-input" formControlName="venue" placeholder="VITS Auditorium" />

                  <label class="field-label" for="evtDesc">Description</label>
                  <input id="evtDesc" type="text" class="dark-input" formControlName="description" placeholder="Brief overview of event format & rules" />

                  <div class="roster-btn-bar">
                    <button type="submit" class="primary-pill-btn" [disabled]="eventForm.invalid">
                      <ion-icon name="add-outline" aria-hidden="true"></ion-icon>
                      <span>{{ editingEventId ? 'Save Changes' : 'Add Event' }}</span>
                    </button>
                    @if (editingEventId) {
                      <button type="button" class="row-action-btn" (click)="cancelEditEvent()">
                        Cancel Edit
                      </button>
                    }
                  </div>
                </form>

                <!-- Existing Events List -->
                @for (evt of allEvents; track evt.id) {
                  <div class="esync-modal-card">
                    <div class="roster-card-header">
                      <div>
                        <span class="action-eyebrow">{{ evt.category }}</span>
                        <h3 class="modal-subtitle">{{ evt.title }}</h3>
                        <span class="muted-meta">
                          {{ evt.date }} • {{ evt.time }} • {{ evt.venue }} (Cap: {{ evt.capacity }})
                        </span>
                      </div>
                    </div>
                    @if (evt.description) {
                      <span class="muted-meta">{{ evt.description }}</span>
                    }
                    <div class="roster-btn-bar">
                      <button type="button" class="row-action-btn check-btn" (click)="startEditEvent(evt)">
                        <ion-icon name="create-outline" aria-hidden="true"></ion-icon>
                        <span>Edit</span>
                      </button>
                      <button type="button" class="row-action-btn remove-btn" (click)="confirmDeleteEvent(evt)">
                        <ion-icon name="trash-outline" aria-hidden="true"></ion-icon>
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                }
              }
            </div>
          </ion-content>
        </ng-template>
      </ion-modal>

      <!-- ================================================================ -->
      <!-- MODAL 3: REGISTRATION ANALYTICS -->
      <!-- ================================================================ -->
      <ion-modal
        [isOpen]="isAnalyticsModalOpen"
        cssClass="esync-modal"
        (didDismiss)="closeAnalyticsModal()">
        <ng-template>
          <ion-header>
            <ion-toolbar class="esync-modal-toolbar">
              <ion-title>Registration Analytics</ion-title>
              <ion-buttons slot="end">
                <ion-button (click)="closeAnalyticsModal()" aria-label="Close analytics modal">
                  <ion-icon slot="icon-only" name="close-outline"></ion-icon>
                </ion-button>
              </ion-buttons>
            </ion-toolbar>
          </ion-header>

          <ion-content class="esync-modal-content">
            <div class="esync-modal-body">
              <div class="esync-modal-card">
                <h3 class="modal-subtitle">Overall Participation ({{ allEvents.length }} Events)</h3>
                <div class="analytics-summary-grid">
                  <div class="stat-card">
                    <span class="stat-val">{{ totalSignupsCount }}</span>
                    <span class="stat-lbl">Total Signups</span>
                  </div>
                  <div class="stat-card">
                    <span class="stat-val">{{ overallCheckedInPct }}%</span>
                    <span class="stat-lbl">Checked-in</span>
                  </div>
                  <div class="stat-card">
                    <span class="stat-val">{{ overallPendingPct }}%</span>
                    <span class="stat-lbl">Pending</span>
                  </div>
                </div>
              </div>

              @for (item of analyticsItems; track item.event.id) {
                <div class="esync-modal-card">
                  <div class="roster-card-header">
                    <div>
                      <span class="action-eyebrow">{{ item.event.category }}</span>
                      <h3 class="modal-subtitle">{{ item.event.title }}</h3>
                    </div>
                    <span class="muted-meta">
                      {{ item.registeredCount }} / {{ item.event.capacity }} filled
                    </span>
                  </div>

                  <div class="progress-block">
                    <div class="progress-label-row">
                      <span>Capacity Utilization</span>
                      <strong>{{ item.fillRatePct }}%</strong>
                    </div>
                    <ion-progress-bar
                      class="esync-progress-bar"
                      [value]="item.fillRatePct / 100">
                    </ion-progress-bar>
                  </div>

                  <div class="analytics-split-row">
                    <span class="split-checked">
                      Checked-in: {{ item.checkedInCount }} ({{ item.checkInPct }}%)
                    </span>
                    <span class="split-pending">
                      Pending: {{ item.pendingCount }} ({{ item.pendingPct }}%)
                    </span>
                  </div>
                </div>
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

    .stats-grid,
    .analytics-summary-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: var(--esync-space-2);
      margin-bottom: var(--esync-space-4);
    }

    .analytics-summary-grid {
      margin-bottom: 0;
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
    }

    .stat-lbl {
      font-size: 11px;
      color: var(--esync-text-secondary);
      margin-top: var(--esync-space-1);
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
    }

    .action-item:hover {
      background: var(--esync-navy-surface-hover);
      border-color: var(--esync-border-card);
    }

    .action-item-primary {
      background: linear-gradient(135deg, rgba(242, 140, 40, 0.22) 0%, rgba(255, 255, 255, 0.06) 100%);
      border: 1.5px solid var(--esync-orange-border);
      padding: var(--esync-space-4);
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
      font-size: 13px;
      font-weight: 600;
      min-height: var(--esync-touch-min);
      text-transform: none;
      margin: 0;
    }

    .camera-viewport {
      position: relative;
      width: 100%;
      min-height: 160px;
      max-height: 240px;
      border-radius: var(--esync-radius-control);
      border: 1px dashed var(--esync-border-card);
      background: rgba(11, 25, 48, 0.85);
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .camera-viewport.active {
      border-style: solid;
      border-color: var(--esync-orange-500);
    }

    .camera-video {
      width: 100%;
      max-height: 240px;
      object-fit: cover;
      display: block;
    }

    .camera-standby {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: var(--esync-space-2);
      padding: var(--esync-space-3);
      text-align: center;
      color: var(--esync-text-secondary);
      font-size: 12.5px;
    }

    .camera-standby ion-icon {
      font-size: 32px;
      color: var(--esync-orange-500);
    }

    .field-label {
      display: block;
      font-size: 12px;
      font-weight: 700;
      color: var(--esync-text-secondary);
      margin-bottom: var(--esync-space-1);
    }

    .dark-input {
      width: 100%;
      min-height: var(--esync-touch-min);
      padding: 0 var(--esync-space-3);
      border-radius: var(--esync-radius-control);
      border: 1px solid var(--esync-border-card);
      background: rgba(11, 25, 48, 0.85);
      color: var(--esync-text-primary);
      font-size: 14px;
      box-sizing: border-box;
    }

    .scan-input-row {
      display: flex;
      gap: var(--esync-space-2);
    }

    .primary-pill-btn {
      min-height: var(--esync-touch-min);
      padding: 0 var(--esync-space-4);
      border: none;
      border-radius: var(--esync-radius-pill);
      background: var(--esync-orange-500);
      color: var(--esync-text-on-orange);
      font-size: 13px;
      font-weight: 700;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: var(--esync-space-1);
      cursor: pointer;
      white-space: nowrap;
    }

    .primary-pill-btn[disabled] {
      opacity: 0.55;
      cursor: not-allowed;
    }

    .quick-badges-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--esync-space-2);
      padding-top: var(--esync-space-2);
    }

    .quick-badges-label {
      font-size: 12px;
      color: var(--esync-text-muted);
    }

    .mini-chip-btn {
      min-height: 36px;
      padding: 4px var(--esync-space-3);
      border-radius: var(--esync-radius-pill);
      border: 1px solid var(--esync-border-card);
      background: rgba(255, 255, 255, 0.08);
      color: var(--esync-text-primary);
      font-size: 12px;
      cursor: pointer;
    }

    .scan-student-header,
    .roster-card-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: var(--esync-space-2);
    }

    .scan-identity-wrap {
      display: flex;
      align-items: center;
      gap: var(--esync-space-2);
      min-width: 0;
    }

    .modal-subtitle {
      margin: 0;
      font-size: 15.5px;
      font-weight: 700;
      color: var(--esync-text-primary);
    }

    .muted-meta {
      font-size: 12px;
      color: var(--esync-text-secondary);
    }

    .roster-rows {
      display: flex;
      flex-direction: column;
      gap: var(--esync-space-2);
    }

    .roster-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--esync-space-2);
      padding: var(--esync-space-2) var(--esync-space-3);
      border-radius: var(--esync-radius-control);
      background: rgba(11, 25, 48, 0.65);
      border: 1px solid var(--esync-border-subtle);
    }

    .roster-row-info {
      display: flex;
      flex-direction: column;
      font-size: 12.5px;
      color: var(--esync-text-primary);
    }

    .roster-row-info span {
      color: var(--esync-text-secondary);
      font-size: 11.5px;
    }

    .roster-row-actions,
    .roster-btn-bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--esync-space-2);
    }

    .row-action-btn {
      min-height: var(--esync-touch-min);
      padding: 0 var(--esync-space-3);
      border-radius: var(--esync-radius-pill);
      border: 1px solid var(--esync-border-card);
      background: rgba(255, 255, 255, 0.08);
      color: var(--esync-text-primary);
      font-size: 12.5px;
      font-weight: 600;
      display: inline-flex;
      align-items: center;
      gap: var(--esync-space-1);
      cursor: pointer;
    }

    .check-btn {
      border-color: var(--esync-orange-border);
      background: var(--esync-orange-soft);
      color: #ffbe7b;
    }

    .remove-btn {
      border-color: var(--esync-danger-border);
      background: rgba(255, 117, 137, 0.12);
      color: #ffb3bf;
    }

    .modal-tab-track {
      display: flex;
      gap: var(--esync-space-1);
      padding: var(--esync-space-1);
      border-radius: var(--esync-radius-pill);
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid var(--esync-border-subtle);
    }

    .modal-tab-btn {
      flex: 1;
      min-height: var(--esync-touch-min);
      border: none;
      border-radius: var(--esync-radius-pill);
      background: transparent;
      color: var(--esync-text-secondary);
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }

    .modal-tab-btn.active {
      background: var(--esync-orange-500);
      color: var(--esync-text-on-orange);
      font-weight: 700;
    }

    .filter-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: var(--esync-space-2);
    }

    .progress-block {
      display: flex;
      flex-direction: column;
      gap: var(--esync-space-1);
    }

    .progress-label-row {
      display: flex;
      justify-content: space-between;
      font-size: 12.5px;
      color: var(--esync-text-secondary);
    }

    .esync-progress-bar {
      height: 10px;
      border-radius: var(--esync-radius-pill);
      --background: rgba(255, 255, 255, 0.1);
      --progress-background: var(--esync-orange-500);
    }

    .analytics-split-row {
      display: flex;
      justify-content: space-between;
      font-size: 12px;
      font-weight: 600;
    }

    .split-checked {
      color: #86efac;
    }

    .split-pending {
      color: #7dd3fc;
    }

    .empty-copy {
      margin: 0;
      color: var(--esync-text-secondary);
    }
  `]
})
export class AdminDashboardPage implements OnInit, OnDestroy, ViewWillEnter, ViewWillLeave {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private eventService = inject(EventService);
  private router = inject(Router);
  private toastCtrl = inject(ToastController);
  private alertCtrl = inject(AlertController);
  private cdr = inject(ChangeDetectorRef);

  @ViewChild('adminAvatarInput') adminAvatarInput?: ElementRef<HTMLInputElement>;
  @ViewChild('qrVideo') qrVideo?: ElementRef<HTMLVideoElement>;
  @ViewChild('qrCanvas') qrCanvas?: ElementRef<HTMLCanvasElement>;

  user: SafeUser | null = null;

  metrics: AdminSummaryMetrics = {
    registeredStudentsCount: 0,
    activeEventsCount: 0,
    checkedInTodayCount: 0
  };
  allEvents: ITlympicsEvent[] = [];
  allRegistrations: EventRegistration[] = [];
  analyticsItems: EventAnalyticsItem[] = [];

  // Modals
  isScannerModalOpen = false;
  isRosterModalOpen = false;
  isAnalyticsModalOpen = false;

  // Camera + Manual QR Scanner State
  isCameraActive = false;
  cameraError = '';
  badgeQuery = '';
  hasSearchedBadge = false;
  scannedRegistrations: EventRegistration[] = [];
  private mediaStream: MediaStream | null = null;
  private scanFrameId: number | null = null;

  // Roster & Event Management CRUD state
  rosterModalTab: 'rosters' | 'events' = 'rosters';
  rosterSearchQuery = '';
  rosterEventFilter = 'all';
  rosterStatusFilter: 'all' | RegistrationStatus = 'all';

  editingEventId: string | null = null;
  eventForm: FormGroup;

  editingRegistrationId: string | null = null;
  participantForm: FormGroup;

  private readonly subs = new Subscription();

  constructor() {
    addIcons({
      addOutline,
      cameraOutline,
      checkmarkDoneCircleOutline,
      chevronForwardOutline,
      closeOutline,
      createOutline,
      logOutOutline,
      peopleOutline,
      personAddOutline,
      personOutline,
      qrCodeOutline,
      scanOutline,
      shieldCheckmarkOutline,
      statsChartOutline,
      stopCircleOutline,
      trashOutline,
      videocamOutline
    });

    this.eventForm = this.fb.group({
      title: ['', [Validators.required, Validators.minLength(3)]],
      category: ['Programming', [Validators.required]],
      date: ['2026-12-14', [Validators.required]],
      time: ['09:00 AM - 12:00 PM', [Validators.required]],
      venue: ['VITS Auditorium', [Validators.required]],
      capacity: [40, [Validators.required, Validators.min(1)]],
      description: ['Official ITlympics competition event.', [Validators.required]]
    });

    this.participantForm = this.fb.group({
      studentName: ['', [Validators.required, Validators.minLength(2)]],
      studentId: ['', [Validators.required]],
      studentNumber: [''],
      eventId: ['evt_pc_assembly', [Validators.required]],
      status: ['Registered', [Validators.required]]
    });
  }

  get distinctBadges(): EventRegistration[] {
    const seen = new Set<string>();
    const list: EventRegistration[] = [];
    for (const reg of this.allRegistrations) {
      if (!seen.has(reg.badgeId)) {
        seen.add(reg.badgeId);
        list.push(reg);
      }
    }
    return list;
  }

  get filteredRegistrations(): EventRegistration[] {
    const q = this.rosterSearchQuery.trim().toLowerCase();
    return this.allRegistrations.filter((reg) => {
      if (this.rosterEventFilter !== 'all' && reg.eventId !== this.rosterEventFilter) {
        return false;
      }
      if (this.rosterStatusFilter !== 'all' && reg.status !== this.rosterStatusFilter) {
        return false;
      }
      if (q) {
        const matchesText =
          reg.studentName.toLowerCase().includes(q) ||
          reg.badgeId.toLowerCase().includes(q) ||
          (reg.studentNumber && reg.studentNumber.toLowerCase().includes(q));
        if (!matchesText) return false;
      }
      return true;
    });
  }

  get totalSignupsCount(): number {
    return this.allRegistrations.length;
  }

  get overallCheckedInPct(): number {
    if (this.allRegistrations.length === 0) return 0;
    const checked = this.allRegistrations.filter((r) => r.status === 'Checked-in').length;
    return Math.round((checked / this.allRegistrations.length) * 100);
  }

  get overallPendingPct(): number {
    return this.allRegistrations.length === 0 ? 0 : 100 - this.overallCheckedInPct;
  }

  ngOnInit(): void {
    this.hydrateUserAndSync();

    this.subs.add(
      this.authService.currentUser$.subscribe((user) => {
        if (user && user.role === 'admin') {
          this.user = user;
          this.cdr.markForCheck();
        }
      })
    );

    this.subs.add(
      this.eventService.events$.subscribe(() => {
        this.syncFromEventService();
      })
    );
    this.subs.add(
      this.eventService.registrations$.subscribe(() => {
        this.syncFromEventService();
      })
    );
  }

  ionViewWillEnter(): void {
    this.hydrateUserAndSync();
  }

  ionViewWillLeave(): void {
    this.stopCameraScan();
    (document.activeElement as HTMLElement)?.blur();
  }

  ngOnDestroy(): void {
    this.stopCameraScan();
    this.subs.unsubscribe();
  }

  private hydrateUserAndSync(): void {
    this.user = this.authService.restoreSession() ?? this.authService.currentUserValue;
    if (!this.user || this.user.role !== 'admin') {
      this.router.navigateByUrl('/home');
      return;
    }
    this.syncFromEventService();
  }

  private syncFromEventService(): void {
    this.allEvents = this.eventService.eventsSnapshot;
    this.allRegistrations = this.eventService.registrationsSnapshot;
    this.metrics = this.eventService.getSummaryMetrics();
    this.analyticsItems = this.eventService.getAnalyticsPerEvent();
    if (this.allEvents.length > 0 && !this.allEvents.some((e) => e.id === this.participantForm.value.eventId)) {
      this.participantForm.patchValue({ eventId: this.allEvents[0].id });
    }
    if (this.hasSearchedBadge && this.badgeQuery.trim()) {
      this.scannedRegistrations = this.eventService.findRegistrationsByBadge(this.badgeQuery);
    }
    this.cdr.markForCheck();
  }

  triggerAvatarPicker(): void {
    this.adminAvatarInput?.nativeElement?.click();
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
        this.cdr.markForCheck();
        await this.presentToast('Admin profile photo updated.', 'success');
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
      this.cdr.markForCheck();
      await this.presentToast('Admin profile photo reset to default icon.', 'warning');
    }
  }

  openScannerModal(): void {
    this.cameraError = '';
    this.isScannerModalOpen = true;
  }

  closeScannerModal(): void {
    this.stopCameraScan();
    this.isScannerModalOpen = false;
  }

  openRosterModal(): void {
    this.isRosterModalOpen = true;
  }

  closeRosterModal(): void {
    this.isRosterModalOpen = false;
  }

  openAnalyticsModal(): void {
    this.isAnalyticsModalOpen = true;
  }

  closeAnalyticsModal(): void {
    this.isAnalyticsModalOpen = false;
  }

  async startCameraScan(): Promise<void> {
    this.cameraError = '';
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      this.cameraError =
        'Camera access is unavailable in this browser. Use manual Badge ID lookup below.';
      this.cdr.markForCheck();
      return;
    }

    try {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' }
      });
      this.isCameraActive = true;
      this.cdr.markForCheck();

      const videoEl = this.qrVideo?.nativeElement;
      if (videoEl) {
        videoEl.srcObject = this.mediaStream;
        await videoEl.play();
        this.scheduleNextScanFrame();
      }
    } catch (err) {
      this.stopCameraScan();
      const msg = err instanceof Error ? err.message : 'Permission denied';
      this.cameraError = `Unable to open camera (${msg}). You can still check in using manual Badge ID below.`;
      this.cdr.markForCheck();
    }
  }

  stopCameraScan(): void {
    if (this.scanFrameId !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this.scanFrameId);
      this.scanFrameId = null;
    }
    if (this.mediaStream) {
      for (const track of this.mediaStream.getTracks()) {
        track.stop();
      }
      this.mediaStream = null;
    }
    if (this.qrVideo?.nativeElement) {
      this.qrVideo.nativeElement.srcObject = null;
    }
    this.isCameraActive = false;
    this.cdr.markForCheck();
  }

  private scheduleNextScanFrame(): void {
    if (!this.isCameraActive || typeof requestAnimationFrame === 'undefined') return;
    this.scanFrameId = requestAnimationFrame(() => this.processVideoFrame());
  }

  private processVideoFrame(): void {
    if (!this.isCameraActive) return;
    const videoEl = this.qrVideo?.nativeElement;
    const canvasEl = this.qrCanvas?.nativeElement;

    if (videoEl && canvasEl && videoEl.readyState >= videoEl.HAVE_ENOUGH_DATA) {
      const width = videoEl.videoWidth;
      const height = videoEl.videoHeight;
      if (width > 0 && height > 0) {
        canvasEl.width = width;
        canvasEl.height = height;
        const ctx = canvasEl.getContext('2d', { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(videoEl, 0, 0, width, height);
          const imageData = ctx.getImageData(0, 0, width, height);
          const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: 'dontInvert'
          });
          if (decoded?.data) {
            this.handleScannedQrData(decoded.data);
            return;
          }
        }
      }
    }
    this.scheduleNextScanFrame();
  }

  handleScannedQrData(rawData: string): void {
    const cleanBadge = rawData.trim();
    if (!cleanBadge) return;
    this.stopCameraScan();
    this.badgeQuery = cleanBadge;
    this.lookupBadge();
    void this.presentToast(`QR Scanned: ${cleanBadge}`, 'success');
  }

  lookupBadge(): void {
    this.hasSearchedBadge = true;
    this.scannedRegistrations = this.eventService.findRegistrationsByBadge(this.badgeQuery);
    this.cdr.markForCheck();
  }

  simulateBadgeScan(badgeId: string): void {
    this.badgeQuery = badgeId;
    this.lookupBadge();
  }

  async markCheckedIn(reg: EventRegistration): Promise<void> {
    this.eventService.setRegistrationStatus(reg.id, 'Checked-in');
    await this.presentToast(
      `Checked in ${reg.studentName} for ${this.getEventTitle(reg.eventId)}.`,
      'success'
    );
  }

  async checkInAllScanned(): Promise<void> {
    const updated = this.eventService.checkInByBadgeId(this.badgeQuery);
    if (updated.length > 0) {
      await this.presentToast(
        `Checked in ${updated.length} registration(s) for ${updated[0].studentName}.`,
        'success'
      );
    }
  }

  async toggleRegistrationStatus(reg: EventRegistration): Promise<void> {
    const nextStatus: RegistrationStatus =
      reg.status === 'Checked-in' ? 'Registered' : 'Checked-in';
    this.eventService.setRegistrationStatus(reg.id, nextStatus);
    await this.presentToast(
      `${reg.studentName} marked as ${nextStatus}.`,
      nextStatus === 'Checked-in' ? 'success' : 'warning'
    );
  }

  saveParticipant(): void {
    if (this.participantForm.invalid) return;
    const val = this.participantForm.value;
    if (this.editingRegistrationId) {
      this.eventService.updateRegistration(this.editingRegistrationId, {
        studentName: val.studentName,
        badgeId: val.studentId,
        studentNumber: val.studentNumber,
        eventId: val.eventId,
        status: val.status
      });
      void this.presentToast(`Updated registration for "${val.studentName}".`, 'success');
      this.cancelEditRegistration();
      return;
    }

    const res = this.eventService.createRegistrationManual({
      studentName: val.studentName,
      studentId: val.studentId,
      studentNumber: val.studentNumber,
      badgeId: val.studentId,
      eventId: val.eventId,
      status: val.status
    });
    void this.presentToast(res.message, res.ok ? 'success' : 'warning');
    if (res.ok) {
      this.cancelEditRegistration();
    }
  }

  startEditRegistration(reg: EventRegistration): void {
    this.editingRegistrationId = reg.id;
    this.participantForm.patchValue({
      studentName: reg.studentName,
      studentId: reg.badgeId,
      studentNumber: reg.studentNumber || '',
      eventId: reg.eventId,
      status: reg.status
    });
  }

  cancelEditRegistration(): void {
    this.editingRegistrationId = null;
    this.participantForm.reset({
      studentName: '',
      studentId: '',
      studentNumber: '',
      eventId: this.allEvents[0]?.id || 'evt_pc_assembly',
      status: 'Registered'
    });
  }

  async confirmRemoveRegistration(reg: EventRegistration): Promise<void> {
    const alert = await this.alertCtrl.create({
      header: 'Remove Registration',
      message: `Remove ${reg.studentName} from ${this.getEventTitle(reg.eventId)}?`,
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Remove',
          role: 'destructive',
          handler: () => {
            this.removeRegistration(reg);
          }
        }
      ]
    });
    await alert.present();
  }

  removeRegistration(reg: EventRegistration): void {
    this.eventService.removeRegistrationById(reg.id);
    if (this.editingRegistrationId === reg.id) {
      this.cancelEditRegistration();
    }
    void this.presentToast(`Removed ${reg.studentName}'s registration.`, 'warning');
  }

  saveEvent(): void {
    if (this.eventForm.invalid) return;
    const val = this.eventForm.value;
    if (this.editingEventId) {
      this.eventService.updateEvent(this.editingEventId, val);
      void this.presentToast(`Updated event "${val.title}".`, 'success');
      this.cancelEditEvent();
    } else {
      this.eventService.createEvent(val);
      void this.presentToast(`Added new event "${val.title}".`, 'success');
      this.cancelEditEvent();
    }
  }

  startEditEvent(evt: ITlympicsEvent): void {
    this.editingEventId = evt.id;
    this.eventForm.patchValue({
      title: evt.title,
      category: evt.category,
      date: evt.date,
      time: evt.time,
      venue: evt.venue,
      capacity: evt.capacity,
      description: evt.description
    });
  }

  cancelEditEvent(): void {
    this.editingEventId = null;
    this.eventForm.reset({
      title: '',
      category: 'Programming',
      date: '2026-12-14',
      time: '09:00 AM - 12:00 PM',
      venue: 'VITS Auditorium',
      capacity: 40,
      description: 'Official ITlympics competition event.'
    });
  }

  async confirmDeleteEvent(evt: ITlympicsEvent): Promise<void> {
    const alert = await this.alertCtrl.create({
      header: 'Delete Event',
      message: `Delete "${evt.title}" and all its associated registrations?`,
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Delete',
          role: 'destructive',
          handler: () => {
            this.deleteEvent(evt);
          }
        }
      ]
    });
    await alert.present();
  }

  deleteEvent(evt: ITlympicsEvent): void {
    this.eventService.deleteEvent(evt.id);
    if (this.editingEventId === evt.id) {
      this.cancelEditEvent();
    }
    void this.presentToast(`Deleted event "${evt.title}".`, 'warning');
  }

  getEventTitle(eventId: string): string {
    return this.allEvents.find((e) => e.id === eventId)?.title || 'Unknown Event';
  }

  getEventTimeVenue(eventId: string): string {
    const evt = this.allEvents.find((e) => e.id === eventId);
    return evt ? `${evt.date} • ${evt.time} • ${evt.venue}` : '';
  }

  onImgError(event: Event): void {
    const img = event.target as HTMLImageElement | null;
    if (img) {
      img.src = 'assets/logo.jpg';
    }
  }

  async onLogout(): Promise<void> {
    this.stopCameraScan();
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
      duration: 2200,
      position: 'top',
      color
    });
    await toast.present();
  }
}
