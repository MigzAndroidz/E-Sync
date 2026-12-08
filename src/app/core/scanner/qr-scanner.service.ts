import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';

/**
 * Native QR scanning via Google ML Kit (Android/iOS). On the web, `isNativeAvailable()` is
 * false and callers fall back to WebQrScanner (jsQR).
 */
@Injectable({ providedIn: 'root' })
export class QrScannerService {
  readonly isNative = Capacitor.isNativePlatform();

  async isNativeAvailable(): Promise<boolean> {
    if (!this.isNative) return false;
    try {
      const { BarcodeScanner } = await import('@capacitor-mlkit/barcode-scanning');
      const { supported } = await BarcodeScanner.isSupported();
      return supported;
    } catch {
      return false;
    }
  }

  /** Opens the native scanner UI and resolves with the QR payload, or null if cancelled. */
  async scanNative(): Promise<string | null> {
    const { BarcodeScanner, BarcodeFormat } = await import('@capacitor-mlkit/barcode-scanning');

    if (Capacitor.getPlatform() === 'android') {
      const { available } = await BarcodeScanner.isGoogleBarcodeScannerModuleAvailable();
      if (!available) {
        await BarcodeScanner.installGoogleBarcodeScannerModule();
        throw new Error('Installing the scanner module from Google Play… try again in a few seconds.');
      }
    } else {
      const perm = await BarcodeScanner.requestPermissions();
      if (perm.camera !== 'granted' && perm.camera !== 'limited') {
        throw new Error('Camera permission denied. Enable it in Settings or use manual lookup.');
      }
    }

    try {
      const { barcodes } = await BarcodeScanner.scan({ formats: [BarcodeFormat.QrCode] });
      return barcodes[0]?.rawValue?.trim() || null;
    } catch (err) {
      // User closed the scanner.
      if (err instanceof Error && /cancel/i.test(err.message)) return null;
      throw err;
    }
  }
}
