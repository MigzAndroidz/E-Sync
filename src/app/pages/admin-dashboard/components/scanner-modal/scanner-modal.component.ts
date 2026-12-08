import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  IonBadge,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonModal,
  IonTitle,
  IonToolbar
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline,
  checkmarkCircleOutline,
  closeOutline,
  personOutline,
  qrCodeOutline,
  scanOutline,
  stopCircleOutline,
  videocamOutline
} from 'ionicons/icons';
import { EsyncEvent, Registration } from '../../../../core/models';
import { CheckInResult } from '../../../../core/data/event-backend';
import { AppError, toUserMessage } from '../../../../core/data/app-error';
import { EventService } from '../../../../core/services/event.service';
import { FeedbackService } from '../../../../core/services/feedback.service';
import { NativeService } from '../../../../core/services/native.service';
import { WebQrScanner } from '../../../../core/scanner/web-qr-scanner';
import { QrScannerService } from '../../../../core/scanner/qr-scanner.service';
import { CheckInQueueService } from '../../../../core/services/check-in-queue.service';

type ScanOutcome =
  | { kind: 'ok'; result: CheckInResult }
  | { kind: 'queued' }
  | { kind: 'error'; message: string };

@Component({
  selector: 'app-scanner-modal',
  templateUrl: './scanner-modal.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    IonBadge,
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonModal,
    IonTitle,
    IonToolbar
  ]
})
export class ScannerModalComponent {
  private readonly eventService = inject(EventService);
  private readonly feedback = inject(FeedbackService);
  private readonly native = inject(NativeService);
  private readonly scanner = inject(QrScannerService);
  readonly queue = inject(CheckInQueueService);

  readonly isOpen = input(false);
  readonly events = input<EsyncEvent[]>([]);
  readonly registrations = input<Registration[]>([]);
  readonly closed = output<void>();

  readonly selectedEventId = signal('');
  readonly cameraActive = signal(false);
  readonly cameraError = signal('');
  readonly busy = signal(false);
  readonly lookupQuery = signal('');
  readonly outcome = signal<ScanOutcome | null>(null);

  private readonly video = viewChild<ElementRef<HTMLVideoElement>>('qrVideo');
  private readonly webScanner = new WebQrScanner({ maxDecodeSize: 640, intervalMs: 150 });

  readonly selectedEvent = computed(() => this.events().find((e) => e.id === this.selectedEventId()));

  readonly lookupResults = computed(() => {
    const q = this.lookupQuery().trim().toLowerCase();
    const eventId = this.selectedEventId();
    if (q.length < 2 || !eventId) return [];
    return this.registrations().filter(
      (r) =>
        r.eventId === eventId &&
        (r.studentNumber?.toLowerCase() === q || r.studentName.toLowerCase().includes(q))
    );
  });

  constructor() {
    addIcons({
      alertCircleOutline,
      checkmarkCircleOutline,
      closeOutline,
      personOutline,
      qrCodeOutline,
      scanOutline,
      stopCircleOutline,
      videocamOutline
    });
    // Default the event selector to the first event.
    effect(() => {
      const events = this.events();
      if (events.length && !events.some((e) => e.id === this.selectedEventId())) {
        this.selectedEventId.set(events[0].id);
      }
    });
    inject(DestroyRef).onDestroy(() => this.stopCamera());
  }

  close(): void {
    this.stopCamera();
    this.outcome.set(null);
    this.closed.emit();
  }

  async startCamera(): Promise<void> {
    this.cameraError.set('');
    this.outcome.set(null);
    if (await this.scanner.isNativeAvailable()) {
      try {
        const data = await this.scanner.scanNative();
        if (data) await this.onScanned(data);
      } catch (err) {
        this.cameraError.set(toUserMessage(err, 'Scanner unavailable. Use manual lookup below.'));
      }
      return;
    }
    const video = this.video()?.nativeElement;
    if (!video) return;
    try {
      this.cameraActive.set(true);
      await this.webScanner.start(video, (data) => {
        this.cameraActive.set(false);
        void this.onScanned(data);
      });
    } catch (err) {
      this.stopCamera();
      this.cameraError.set(
        `Unable to open the camera (${toUserMessage(err, 'permission denied')}). Use manual lookup below.`
      );
    }
  }

  stopCamera(): void {
    this.webScanner.stop(this.video()?.nativeElement);
    this.cameraActive.set(false);
  }

  async onScanned(token: string): Promise<void> {
    const eventId = this.selectedEventId();
    if (!eventId) {
      this.outcome.set({ kind: 'error', message: 'Select the event you are checking in for first.' });
      return;
    }
    this.busy.set(true);
    try {
      const result = await this.queue.checkIn(token, eventId, Date.now());
      if (result === 'queued') {
        this.outcome.set({ kind: 'queued' });
        await this.native.tap();
        return;
      }
      this.outcome.set({ kind: 'ok', result });
      if (result.alreadyCheckedIn) {
        await this.native.warning();
      } else {
        await this.native.success();
      }
    } catch (err) {
      await this.native.warning();
      this.outcome.set({
        kind: 'error',
        message: err instanceof AppError || err instanceof Error ? err.message : 'Check-in failed.'
      });
    } finally {
      this.busy.set(false);
    }
  }

  async manualCheckIn(reg: Registration): Promise<void> {
    const ok = await this.feedback.run(
      () => this.eventService.setStatus(reg.id, 'Checked-in'),
      `Checked in ${reg.studentName} (manual).`
    );
    if (ok.ok) await this.native.success();
  }

  eventTitle(eventId: string): string {
    return this.events().find((e) => e.id === eventId)?.title ?? 'Unknown event';
  }
}
