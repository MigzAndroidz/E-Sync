import { ChangeDetectionStrategy, Component, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { IonIcon, IonSpinner } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { cameraOutline, personOutline } from 'ionicons/icons';
import { AppUser } from '../../../core/models';
import { AuthService } from '../../../core/services/auth.service';
import { FeedbackService } from '../../../core/services/feedback.service';

/** Profile card with avatar upload/remove. Extra content (status rows) is projected. */
@Component({
  selector: 'app-profile-card',
  templateUrl: './profile-card.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonIcon, IonSpinner]
})
export class ProfileCardComponent {
  private readonly auth = inject(AuthService);
  private readonly feedback = inject(FeedbackService);

  readonly user = input.required<AppUser>();
  readonly label = input('Profile');
  readonly showStudentNumber = input(false);

  readonly uploading = signal(false);
  private readonly fileInput = viewChild<ElementRef<HTMLInputElement>>('fileInput');

  constructor() {
    addIcons({ cameraOutline, personOutline });
  }

  pickAvatar(): void {
    this.fileInput()?.nativeElement.click();
  }

  async onFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.uploading.set(true);
    await this.feedback.run(() => this.auth.updateAvatar(file), 'Profile photo updated.');
    this.uploading.set(false);
  }

  async removeAvatar(): Promise<void> {
    this.uploading.set(true);
    await this.feedback.run(() => this.auth.removeAvatar(), 'Profile photo removed.');
    this.uploading.set(false);
  }
}
