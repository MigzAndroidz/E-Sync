import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'ph.edu.vits.esync',
  appName: 'E-Sync',
  webDir: 'www',
  plugins: {
    // Keep form fields visible above the soft keyboard on Android (edge-to-edge).
    Keyboard: { resizeOnFullScreen: true }
  }
};

export default config;
