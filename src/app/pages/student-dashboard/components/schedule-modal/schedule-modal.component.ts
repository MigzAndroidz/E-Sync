import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { IonBadge, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonModal, IonTitle, IonToolbar } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { alertCircleOutline, calendarOutline, closeOutline, locationOutline, timeOutline } from 'ionicons/icons';
import { StudentScheduleItem } from '../../../../core/models';
import { formatDateLabel } from '../../../../core/util/dates';

@Component({
  selector: 'app-schedule-modal',
  templateUrl: './schedule-modal.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonBadge, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonModal, IonTitle, IonToolbar]
})
export class ScheduleModalComponent {
  readonly isOpen = input(false);
  readonly items = input<StudentScheduleItem[]>([]);
  readonly closed = output<void>();
  readonly browse = output<void>();
  readonly formatDate = formatDateLabel;

  constructor() {
    addIcons({ alertCircleOutline, calendarOutline, closeOutline, locationOutline, timeOutline });
  }
}
