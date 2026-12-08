import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonModal, IonTitle, IonToolbar } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline,
  calendarOutline,
  checkmarkCircleOutline,
  closeCircleOutline,
  closeOutline,
  locationOutline,
  searchOutline,
  timeOutline
} from 'ionicons/icons';
import { EsyncEvent, Registration } from '../../../../core/models';
import { remainingSlots } from '../../../../core/domain/analytics';
import { findConflicts } from '../../../../core/domain/schedule';
import { formatDateLabel } from '../../../../core/util/dates';
import { EventService } from '../../../../core/services/event.service';
import { FeedbackService } from '../../../../core/services/feedback.service';
import { NativeService } from '../../../../core/services/native.service';

@Component({
  selector: 'app-event-catalog-modal',
  templateUrl: './event-catalog-modal.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonModal, IonTitle, IonToolbar]
})
export class EventCatalogModalComponent {
  private readonly eventService = inject(EventService);
  private readonly feedback = inject(FeedbackService);
  private readonly native = inject(NativeService);

  readonly isOpen = input(false);
  readonly events = input<EsyncEvent[]>([]);
  readonly myRegistrations = input<Registration[]>([]);
  readonly closed = output<void>();

  readonly query = signal('');
  readonly category = signal('All');
  readonly pendingId = signal<string | null>(null);
  readonly formatDate = formatDateLabel;

  readonly categories = computed(() => ['All', ...new Set(this.events().map((e) => e.category))]);

  readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    const cat = this.category();
    return this.events().filter(
      (e) =>
        (cat === 'All' || e.category === cat) &&
        (!q ||
          [e.title, e.category, e.venue, e.description].some((f) => f.toLowerCase().includes(q)))
    );
  });

  private readonly regByEvent = computed(
    () => new Map(this.myRegistrations().map((r) => [r.eventId, r] as const))
  );
  private readonly myEvents = computed(() => {
    const ids = this.regByEvent();
    return this.events().filter((e) => ids.has(e.id));
  });

  constructor() {
    addIcons({
      alertCircleOutline,
      calendarOutline,
      checkmarkCircleOutline,
      closeCircleOutline,
      closeOutline,
      locationOutline,
      searchOutline,
      timeOutline
    });
  }

  registration(eventId: string): Registration | undefined {
    return this.regByEvent().get(eventId);
  }

  slots(evt: EsyncEvent): number {
    return remainingSlots(evt);
  }

  conflicts(evt: EsyncEvent): string[] {
    return this.registration(evt.id) ? [] : findConflicts(evt, this.myEvents());
  }

  async toggle(evt: EsyncEvent): Promise<void> {
    const reg = this.registration(evt.id);
    if (!reg) {
      const clashes = this.conflicts(evt);
      if (
        clashes.length &&
        !(await this.feedback.confirm(
          'Schedule conflict',
          `${evt.title} overlaps with ${clashes.join(', ')}. Register anyway?`,
          'Register'
        ))
      ) {
        return;
      }
    }
    this.pendingId.set(evt.id);
    const result = await this.feedback.run<unknown>(
      () => (reg ? this.eventService.cancel(evt.id) : this.eventService.register(evt.id)),
      reg
        ? `Cancelled registration for ${evt.title}.`
        : `Submitted ${evt.title} — pending Admin confirmation!`
    );
    this.pendingId.set(null);
    if (result.ok && !reg) await this.native.success();
  }
}
