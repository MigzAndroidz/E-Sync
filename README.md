# E-Sync

ITlympics event registration and QR check-in app for VITS, built with Ionic + Angular + Capacitor.

* **Students** sign up, register for ITlympics events, see schedule conflicts, and present a QR badge.
* **Admins / officers** scan badges to check participants in, manage rosters and events, and view analytics.

## Requirements

* Node.js >= 22.12 and npm >= 10
* Android Studio + JDK 21 (for the Android build)

## Getting started

```bash
npm ci
npm start          # dev server on http://localhost:4200
npm run lint
npm test           # Vitest unit tests (jsdom)
npm run build      # production build to www/
```

## Android build

```bash
npm run build
npx cap sync android
npx cap open android   # build / run from Android Studio
```

The Android application id is `ph.edu.vits.esync`. Release builds have R8 minification enabled
(`android/app/proguard-rules.pro` keeps Capacitor classes) and `allowBackup` disabled.
