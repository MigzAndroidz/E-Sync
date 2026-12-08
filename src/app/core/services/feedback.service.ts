import { Injectable, inject } from '@angular/core';
import { AlertController, ToastController } from '@ionic/angular';
import { toUserMessage } from '../data/app-error';

export type RunResult<T> = { ok: true; value: T } | { ok: false };

export type ToastTone = 'success' | 'warning' | 'danger';

/** Centralised user feedback so errors are always surfaced instead of swallowed. */
@Injectable({ providedIn: 'root' })
export class FeedbackService {
  private readonly toastCtrl = inject(ToastController);
  private readonly alertCtrl = inject(AlertController);

  async toast(message: string, tone: ToastTone = 'success', duration = 2500): Promise<void> {
    const toast = await this.toastCtrl.create({
      message,
      duration,
      position: 'top',
      color: tone,
      buttons: [{ text: 'Dismiss', role: 'cancel' }]
    });
    await toast.present();
  }

  error(err: unknown, fallback?: string): Promise<void> {
    console.error(err);
    return this.toast(toUserMessage(err, fallback), 'danger', 3500);
  }

  /** Runs an async action, toasting `successMessage` on success and the error otherwise. */
  async run<T>(
    action: () => Promise<T>,
    successMessage?: string | ((r: T) => string)
  ): Promise<RunResult<T>> {
    try {
      const value = await action();
      if (successMessage) {
        void this.toast(typeof successMessage === 'function' ? successMessage(value) : successMessage);
      }
      return { ok: true, value };
    } catch (err) {
      void this.error(err);
      return { ok: false };
    }
  }

  async confirm(header: string, message: string, confirmText = 'Confirm'): Promise<boolean> {
    const alert = await this.alertCtrl.create({
      header,
      message,
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        { text: confirmText, role: 'destructive' }
      ]
    });
    await alert.present();
    const { role } = await alert.onDidDismiss();
    return role === 'destructive';
  }
}
