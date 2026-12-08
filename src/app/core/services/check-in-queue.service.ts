import { Injectable, inject, signal } from '@angular/core';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { AppError } from '../data/app-error';
import { CheckInResult } from '../data/event-backend';
import { newId } from '../util/id';
import { EventService } from './event.service';
import { FeedbackService } from './feedback.service';

export interface QueuedScan {
  id: string;
  token: string;
  eventId: string;
  scannedAt: number;
}

const STORAGE_KEY = 'esync_checkin_queue';

/**
 * Check-in with an offline queue: if the admin device is offline when a badge is scanned,
 * the scan (with its scan time) is stored locally and submitted when connectivity returns.
 * The server accepts it if the badge was still valid at scan time (see functions/badge-token.ts).
 */
@Injectable({ providedIn: 'root' })
export class CheckInQueueService {
  private readonly eventService = inject(EventService);
  private readonly feedback = inject(FeedbackService);
  private flushing = false;

  readonly pending = signal<QueuedScan[]>(this.load());

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => void this.flush());
    }
    if (Capacitor.isNativePlatform()) {
      void App.addListener('resume', () => void this.flush());
    }
  }

  /** Returns the result, or `'queued'` when offline. Other errors are thrown. */
  async checkIn(token: string, eventId: string, scannedAt = Date.now()): Promise<CheckInResult | 'queued'> {
    try {
      return await this.eventService.checkIn(token, eventId, scannedAt);
    } catch (err) {
      if (isOfflineError(err)) {
        this.enqueue({ id: newId('scan'), token, eventId, scannedAt });
        return 'queued';
      }
      throw err;
    }
  }

  async flush(): Promise<void> {
    if (this.flushing || this.pending().length === 0 || !isOnline()) return;
    this.flushing = true;
    let synced = 0;
    try {
      for (const scan of [...this.pending()]) {
        try {
          await this.eventService.checkIn(scan.token, scan.eventId, scan.scannedAt);
          synced++;
          this.remove(scan.id);
        } catch (err) {
          if (isOfflineError(err)) break; // still offline; retry later
          this.remove(scan.id); // permanent failure (expired, invalid…): report and drop
          await this.feedback.error(err, 'A queued check-in could not be synced.');
        }
      }
      if (synced > 0) await this.feedback.toast(`Synced ${synced} offline check-in(s).`);
    } finally {
      this.flushing = false;
    }
  }

  private enqueue(scan: QueuedScan): void {
    this.pending.update((q) => [...q, scan]);
    this.save();
  }

  private remove(id: string): void {
    this.pending.update((q) => q.filter((s) => s.id !== id));
    this.save();
  }

  private load(): QueuedScan[] {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]') as QueuedScan[];
    } catch {
      return [];
    }
  }

  private save(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.pending()));
    } catch (err) {
      void this.feedback.error(err, 'Could not save the offline check-in queue.');
    }
  }
}

function isOnline(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine;
}

/** Network failures surface as 'offline' (or as an internal error while the device is offline). */
export function isOfflineError(err: unknown): boolean {
  if (err instanceof AppError && err.code === 'offline') return true;
  return !isOnline() && err instanceof AppError && (err.code === 'unknown' || err.code === 'offline');
}
