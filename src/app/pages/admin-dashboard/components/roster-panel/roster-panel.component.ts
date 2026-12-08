import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { IonBadge, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { addOutline, personAddOutline, personOutline, trashOutline } from 'ionicons/icons';
import { EsyncEvent, Registration, RegistrationStatus } from '../../../../core/models';
import { EventService } from '../../../../core/services/event.service';
import { FeedbackService } from '../../../../core/services/feedback.service';

@Component({
  selector: 'app-roster-panel',
  templateUrl: './roster-panel.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, ReactiveFormsModule, IonBadge, IonIcon]
})
export class RosterPanelComponent {
  private readonly eventService = inject(EventService);
  private readonly feedback = inject(FeedbackService);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly events = input<EsyncEvent[]>([]);
  readonly registrations = input<Registration[]>([]);

  readonly search = signal('');
  readonly eventFilter = signal('all');
  readonly statusFilter = signal<'all' | RegistrationStatus>('all');
  readonly saving = signal(false);
  readonly canManageBadges = this.eventService.supportsBadgeRevocation;

  readonly addForm = this.fb.group({
    studentNumber: ['', [Validators.required, Validators.pattern(/^\d{2}-\d{4,6}$/)]],
    eventId: ['', [Validators.required]]
  });

  readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    const ev = this.eventFilter();
    const st = this.statusFilter();
    return this.registrations().filter(
      (r) =>
        (ev === 'all' || r.eventId === ev) &&
        (st === 'all' || r.status === st) &&
        (!q ||
          r.studentName.toLowerCase().includes(q) ||
          (r.studentNumber ?? '').toLowerCase().includes(q))
    );
  });

  constructor() {
    addIcons({ addOutline, personAddOutline, personOutline, trashOutline });
  }

  eventTitle(eventId: string): string {
    return this.events().find((e) => e.id === eventId)?.title ?? 'Unknown event';
  }

  async addParticipant(): Promise<void> {
    if (this.addForm.invalid) {
      this.addForm.markAllAsTouched();
      return;
    }
    const { studentNumber, eventId } = this.addForm.getRawValue();
    this.saving.set(true);
    const res = await this.feedback.run(
      () => this.eventService.addRegistration(studentNumber.trim(), eventId),
      (r) => `Added ${r.studentName} to ${this.eventTitle(r.eventId)}.`
    );
    this.saving.set(false);
    if (res.ok) this.addForm.reset({ studentNumber: '', eventId });
  }

  async approve(reg: Registration): Promise<void> {
    await this.feedback.run(
      () => this.eventService.approveRegistration(reg.id),
      `Approved ${reg.studentName} for ${this.eventTitle(reg.eventId)}.`
    );
  }

  async toggleStatus(reg: Registration): Promise<void> {
    const next: RegistrationStatus = reg.status === 'Checked-in' ? 'Registered' : 'Checked-in';
    await this.feedback.run(
      () => this.eventService.setStatus(reg.id, next),
      `${reg.studentName} marked as ${next}.`
    );
  }

  async revokeBadge(reg: Registration): Promise<void> {
    const ok = await this.feedback.confirm(
      'Revoke Badge',
      `Revoke ${reg.studentName}'s QR badge for ${this.eventTitle(reg.eventId)}? It will stop working at the gate until you reissue it.`,
      'Revoke'
    );
    if (!ok) return;
    await this.feedback.run(() => this.eventService.revokeBadge(reg.id), `Badge revoked for ${reg.studentName}.`);
  }

  async reissueBadge(reg: Registration): Promise<void> {
    const ok = await this.feedback.confirm(
      'Reissue Badge',
      `Issue a new QR badge for ${reg.studentName}? Their old QR (and any screenshot of it) stops working.`,
      'Reissue'
    );
    if (!ok) return;
    await this.feedback.run(
      () => this.eventService.regenerateBadge(reg.id),
      `New badge issued; ${reg.studentName} should reopen their pass.`
    );
  }

  async remove(reg: Registration): Promise<void> {
    const ok = await this.feedback.confirm(
      'Remove Registration',
      `Remove ${reg.studentName} from ${this.eventTitle(reg.eventId)}?`,
      'Remove'
    );
    if (!ok) return;
    await this.feedback.run(
      () => this.eventService.removeRegistration(reg.id),
      `Removed ${reg.studentName}'s registration.`
    );
  }
}
