import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { addOutline, createOutline, sparklesOutline, trashOutline } from 'ionicons/icons';
import { OFFICIAL_ITLYMPICS_EVENTS } from '../../../../core/data/seed/itlympics-events';
import { EsyncEvent, EventInput } from '../../../../core/models';
import { EventService } from '../../../../core/services/event.service';
import { FeedbackService } from '../../../../core/services/feedback.service';

const EMPTY_EVENT: EventInput = {
  title: '',
  category: 'Programming',
  date: '',
  time: '09:00 AM - 12:00 PM',
  venue: 'VITS Auditorium',
  capacity: 40,
  description: ''
};

@Component({
  selector: 'app-events-panel',
  templateUrl: './events-panel.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, IonIcon]
})
export class EventsPanelComponent {
  private readonly eventService = inject(EventService);
  private readonly feedback = inject(FeedbackService);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly events = input<EsyncEvent[]>([]);
  readonly editingId = signal<string | null>(null);
  readonly saving = signal(false);

  readonly presetEvents: readonly { title: string; category: string }[] = [
    { title: 'PC Assembly and Disassembly', category: 'Hardware & Networking' },
    { title: 'Database Programming', category: 'Programming' },
    { title: 'Web Design', category: 'Design & Multimedia' },
    { title: 'PC Networking', category: 'Hardware & Networking' },
    { title: 'Java Programming', category: 'Programming' },
    { title: 'C# Programming', category: 'Programming' },
    { title: 'Python Programming', category: 'Programming' },
    { title: 'IT Quiz Bee', category: 'Academic' },
    { title: 'Cybersecurity', category: 'Security & Systems' },
    { title: 'Linux Administration', category: 'Security & Systems' },
    { title: 'Motion Graphics', category: 'Design & Multimedia' },
    { title: 'Digital Poster Making', category: 'Design & Multimedia' },
    { title: 'Battle of the Bands', category: 'Special Events' },
    { title: 'GameCon', category: 'Esports & Gaming' },
    { title: 'IT Film Fest', category: 'Design & Multimedia' }
  ];

  readonly missingPresets = computed(() => {
    const existing = new Set(this.events().map((e) => e.title.trim().toLowerCase()));
    return OFFICIAL_ITLYMPICS_EVENTS.filter((e) => !existing.has(e.title.trim().toLowerCase()));
  });

  readonly form = this.fb.group({
    title: [EMPTY_EVENT.title, [Validators.required, Validators.minLength(3)]],
    category: [EMPTY_EVENT.category, [Validators.required]],
    date: [EMPTY_EVENT.date, [Validators.required]],
    time: [EMPTY_EVENT.time, [Validators.required, Validators.pattern(/^\d{1,2}:\d{2}\s*(AM|PM)\s*-\s*\d{1,2}:\d{2}\s*(AM|PM)$/i)]],
    venue: [EMPTY_EVENT.venue, [Validators.required]],
    capacity: [EMPTY_EVENT.capacity, [Validators.required, Validators.min(1), Validators.max(5000)]],
    description: [EMPTY_EVENT.description]
  });

  constructor() {
    addIcons({ addOutline, createOutline, sparklesOutline, trashOutline });
  }

  async seedAllEvents(): Promise<void> {
    const missing = this.missingPresets();
    if (missing.length === 0) return;

    const categoryMap = new Map(this.presetEvents.map((p) => [p.title, p.category]));
    this.saving.set(true);
    await this.feedback.run(async () => {
      for (const item of missing) {
        const { id: _ignored, ...rest } = item;
        await this.eventService.createEvent({
          ...rest,
          category: categoryMap.get(rest.title) ?? rest.category
        });
      }
    }, `Seeded ${missing.length} ITlympics event${missing.length === 1 ? '' : 's'}.`);
    this.saving.set(false);
  }

  async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const id = this.editingId();
    this.saving.set(true);
    const done = await this.feedback.run<unknown>(
      () => (id ? this.eventService.updateEvent(id, value) : this.eventService.createEvent(value)),
      id ? `Updated "${value.title}".` : `Added "${value.title}".`
    );
    this.saving.set(false);
    if (done.ok) this.cancelEdit();
  }

  startEdit(evt: EsyncEvent): void {
    this.editingId.set(evt.id);
    const { title, category, date, time, venue, capacity, description } = evt;
    this.form.setValue({ title, category, date, time, venue, capacity, description });
  }

  cancelEdit(): void {
    this.editingId.set(null);
    this.form.reset(EMPTY_EVENT);
  }

  async confirmDelete(evt: EsyncEvent): Promise<void> {
    const ok = await this.feedback.confirm(
      'Delete Event',
      `Delete "${evt.title}" and all of its registrations? This cannot be undone.`,
      'Delete'
    );
    if (!ok) return;
    await this.feedback.run(() => this.eventService.deleteEvent(evt.id), `Deleted "${evt.title}".`);
    if (this.editingId() === evt.id) this.cancelEdit();
  }

  onPresetChange(): void {
    const selected = this.form.controls.title.value;
    const match = this.presetEvents.find((p) => p.title === selected);
    if (match) {
      this.form.controls.category.setValue(match.category);
    }
  }

  isPresetTitle(title: string): boolean {
    return this.presetEvents.some((p) => p.title === title);
  }

  invalid(name: keyof EventInput): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || c.dirty);
  }
}
