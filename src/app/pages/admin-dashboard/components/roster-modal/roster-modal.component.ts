import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonModal, IonTitle, IonToolbar } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { closeOutline } from 'ionicons/icons';
import { EsyncEvent, Registration } from '../../../../core/models';
import { RosterPanelComponent } from '../roster-panel/roster-panel.component';
import { EventsPanelComponent } from '../events-panel/events-panel.component';

@Component({
  selector: 'app-roster-modal',
  templateUrl: './roster-modal.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonModal,
    IonTitle,
    IonToolbar,
    RosterPanelComponent,
    EventsPanelComponent
  ]
})
export class RosterModalComponent {
  readonly isOpen = input(false);
  readonly events = input<EsyncEvent[]>([]);
  readonly registrations = input<Registration[]>([]);
  readonly closed = output<void>();
  readonly tab = signal<'rosters' | 'events'>('rosters');

  constructor() {
    addIcons({ closeOutline });
  }
}
