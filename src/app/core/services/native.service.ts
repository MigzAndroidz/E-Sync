import { Injectable, NgZone, inject } from '@angular/core';
import { Location } from '@angular/common';
import { Router } from '@angular/router';
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { StatusBar, Style } from '@capacitor/status-bar';
import { Platform } from '@ionic/angular';

/** Thin wrapper around Capacitor plugins; every call is a safe no-op on the web. */
@Injectable({ providedIn: 'root' })
export class NativeService {
  private readonly platform = inject(Platform);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly zone = inject(NgZone);

  readonly isNative = Capacitor.isNativePlatform();

  async init(): Promise<void> {
    if (!this.isNative) return;
    try {
      await StatusBar.setStyle({ style: Style.Dark });
      if (Capacitor.getPlatform() === 'android') {
        await StatusBar.setBackgroundColor({ color: '#0B1930' });
      }
    } catch (err) {
      console.warn('StatusBar unavailable', err);
    }

    // Hardware back button: close overlays first (Ionic handles priority 100), then navigate
    // back, and exit the app from root screens.
    this.platform.backButton.subscribeWithPriority(-1, () => {
      this.zone.run(() => {
        const url = this.router.url;
        if (url === '/home' || url === '/student-dashboard' || url === '/admin-dashboard') {
          void App.exitApp();
        } else {
          this.location.back();
        }
      });
    });
  }

  async success(): Promise<void> {
    if (!this.isNative) return;
    try {
      await Haptics.notification({ type: NotificationType.Success });
    } catch {
      /* haptics are best-effort */
    }
  }

  async warning(): Promise<void> {
    if (!this.isNative) return;
    try {
      await Haptics.notification({ type: NotificationType.Warning });
    } catch {
      /* best-effort */
    }
  }

  async tap(): Promise<void> {
    if (!this.isNative) return;
    try {
      await Haptics.impact({ style: ImpactStyle.Light });
    } catch {
      /* best-effort */
    }
  }
}
