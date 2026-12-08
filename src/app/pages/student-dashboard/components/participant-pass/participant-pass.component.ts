import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonIcon, IonRippleEffect, IonSpinner } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { chevronForwardOutline, lockClosedOutline, qrCodeOutline, refreshOutline } from 'ionicons/icons';
import QRCode from 'qrcode';
import { StudentScheduleItem } from '../../../../core/models';
import { EventService } from '../../../../core/services/event.service';
import { toUserMessage } from '../../../../core/data/app-error';

/** Refresh the badge this long before it expires. */
export const TOKEN_REFRESH_LEAD_MS = 30_000;

/**
 * Participant pass: shows the QR badge for the selected registration.
 * Blaze: short-lived server-signed token, refreshed automatically before it expires.
 * Spark: static random token that organizers can revoke/reissue.
 */
@Component({
  selector: 'app-participant-pass',
  templateUrl: './participant-pass.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, IonIcon, IonRippleEffect, IonSpinner]
})
export class ParticipantPassComponent {
  private readonly eventService = inject(EventService);

  readonly items = input<StudentScheduleItem[]>([]);

  readonly expanded = signal(false);
  readonly selectedRegId = signal('');
  readonly qrDataUrl = signal('');
  /** 0 = static (non-expiring) token. */
  readonly expiresAt = signal(0);
  readonly rotating = computed(() => this.expiresAt() > 0);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly now = signal(Date.now());

  readonly selected = computed<StudentScheduleItem | undefined>(
    () => this.items().find((i) => i.registration.id === this.selectedRegId()) ?? this.items()[0]
  );
  readonly secondsLeft = computed(() => Math.max(0, Math.round((this.expiresAt() - this.now()) / 1000)));

  private refreshTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly tick = setInterval(() => this.now.set(Date.now()), 1000);

  constructor() {
    addIcons({ chevronForwardOutline, lockClosedOutline, qrCodeOutline, refreshOutline });

    // (Re)issue a token whenever the pass is opened or the selected registration changes.
    effect(() => {
      const open = this.expanded();
      const item = this.selected();
      untracked(() => {
        this.clearRefresh();
        if (open && item && item.registration.status === 'Registered') {
          void this.loadToken(item.registration.id);
        } else {
          this.qrDataUrl.set('');
          this.error.set('');
        }
      });
    });

    inject(DestroyRef).onDestroy(() => {
      this.clearRefresh();
      clearInterval(this.tick);
    });
  }

  toggle(): void {
    this.expanded.update((v) => !v);
  }

  async loadToken(regId: string): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const { token, expiresAt } = await this.eventService.issueBadgeToken(regId);
      const dataUrl = await QRCode.toDataURL(token, {
        width: 240,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: { dark: '#0B1930', light: '#FFFFFF' }
      });
      this.qrDataUrl.set(dataUrl);
      this.expiresAt.set(expiresAt ?? 0);
      this.now.set(Date.now());
      if (!expiresAt) return; // static token: nothing to refresh
      const delay = Math.max(5_000, expiresAt - Date.now() - TOKEN_REFRESH_LEAD_MS);
      this.refreshTimer = setTimeout(() => {
        if (this.expanded() && this.selected()?.registration.id === regId) void this.loadToken(regId);
      }, delay);
    } catch (err) {
      this.qrDataUrl.set('');
      this.error.set(toUserMessage(err, 'Could not load your pass. Check your connection and retry.'));
    } finally {
      this.loading.set(false);
    }
  }

  retry(): void {
    const item = this.selected();
    if (item) void this.loadToken(item.registration.id);
  }

  private clearRefresh(): void {
    if (this.refreshTimer) clearTimeout(this.refreshTimer);
    this.refreshTimer = null;
  }
}
