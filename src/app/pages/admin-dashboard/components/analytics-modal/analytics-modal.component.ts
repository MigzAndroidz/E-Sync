import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonModal,
  IonProgressBar,
  IonTitle,
  IonToolbar
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { closeOutline } from 'ionicons/icons';
import { EsyncEvent, Registration } from '../../../../core/models';
import { analyticsPerEvent, overallCheckInPct } from '../../../../core/domain/analytics';

@Component({
  selector: 'app-analytics-modal',
  templateUrl: './analytics-modal.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonModal, IonProgressBar, IonTitle, IonToolbar]
})
export class AnalyticsModalComponent {
  readonly isOpen = input(false);
  readonly events = input<EsyncEvent[]>([]);
  readonly registrations = input<Registration[]>([]);
  readonly closed = output<void>();

  readonly items = computed(() => analyticsPerEvent(this.events(), this.registrations()));
  readonly checkedInPct = computed(() => overallCheckInPct(this.registrations()));
  readonly pendingPct = computed(() => (this.registrations().length ? 100 - this.checkedInPct() : 0));

  constructor() {
    addIcons({ closeOutline });
  }
}
