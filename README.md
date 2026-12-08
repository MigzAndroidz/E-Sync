# E-Sync

ITlympics event registration and QR check-in app for VITS, built with **Ionic 9 + Angular 22 (standalone, signals) + Capacitor 8 + Firebase**.

* **Students** sign up, register for ITlympics events (capacity enforced server-side), see schedule conflicts, and show a **rotating, server-signed QR pass**.
* **Admins / officers** scan passes to check participants in for a specific event, manage rosters and events, and view live analytics.

---

## Architecture

```
src/app
├── core
│   ├── models.ts                 # AppUser, EsyncEvent, Registration, …
│   ├── domain/                   # pure logic: schedule conflicts, capacity, analytics (unit-tested)
│   ├── data/
│   │   ├── auth-backend.ts       # abstract AuthBackend  ┐ pages depend only on these
│   │   ├── event-backend.ts      # abstract EventBackend ┘ (via AuthService / EventService)
│   │   ├── firebase/             # Firebase implementation (Auth, Firestore, Functions, Storage)
│   │   └── providers.ts          # provideBackend() → Firebase
│   ├── services/                 # AuthService, EventService, Feedback (toasts), Native (Capacitor), …
│   ├── scanner/                  # QR scanning (native ML Kit + web jsQR fallback)
│   └── guards/role.guard.ts      # UX-only route guard (security lives in rules/functions)
├── home/                         # sign-in / sign-up
├── pages/student-dashboard/      # page + participant-pass, event-catalog-modal, schedule-modal
├── pages/admin-dashboard/        # page + scanner-modal, roster-modal (roster/events panels), analytics-modal
└── shared/components/            # profile-card
src/testing/                      # in-memory backend test doubles
functions/                        # Cloud Functions (TypeScript): registrations, badge tokens, check-in
firestore.rules, storage.rules    # security rules (roles via the `admin` custom claim)
```

**Security model**

| Concern | Where it's enforced |
|---|---|
| Who is an admin | Firebase Auth custom claim `admin: true` (set by `functions/scripts/set-admin.ts` or the `setAdminRole` callable). Self sign-up is always a student. |
| Event capacity, duplicates | `registerForEvent` / `adminAddRegistration` callables run a Firestore transaction on `events/{id}.registeredCount`. Clients cannot write `registrations`. |
| Check-in | `checkIn` callable verifies an HMAC-SHA256 badge token (regId, eventId, uid, exp), its expiry, and that it matches the selected event; transactional and idempotent; logged in `checkins/`. |
| Profiles / avatars | Owners can only change `avatarUrl`; avatars live in Storage at `avatars/{uid}/avatar.jpg` (< 1 MB, images only). |

**Firestore collections**: `users/{uid}`, `studentNumbers/{studentNumber}` (unique index + student-number login lookup), `events/{eventId}`, `registrations/{eventId}_{uid}`, `checkins/{registrationId}`.

**Offline**: Firestore uses a persistent IndexedDB cache, so events, schedules and rosters load offline. Badge scans made while offline are queued on the admin device and submitted when it reconnects (the server accepts them if they were scanned before the token expired, within 12 h).

---

## Requirements

* Node.js ≥ 22.12 and npm ≥ 10
* Java 21+ (only for the Firebase emulators / rules tests)
* Android Studio + JDK 21 (for the Android build)

## Local development (emulators, no real Firebase project needed)

```bash
npm ci && npm --prefix functions ci
cp functions/.secret.local.example functions/.secret.local   # dev badge-signing secret
npm run emulators        # terminal 1: Auth, Firestore, Functions, Storage + UI at http://localhost:4000
npm run seed:emulator    # terminal 2: 15 events + demo accounts (dev only)
npm start                # terminal 3: http://localhost:4200 (environment.ts points at the emulators)
```

Demo accounts created by the seed script (emulator only): `admin@demo.local` / `demo-admin-pass`, `student@demo.local` or `20-1234` / `demo-student-pass`.

```bash
npm run lint
npm test                 # app unit tests (Vitest)
npm run functions:test   # Cloud Functions unit tests (token signing/verification, rules)
npm run test:rules       # Firestore/Storage security-rules tests (needs Java; runs the emulators)
npm run test:integration # callable Functions end-to-end on the emulators (capacity races, signed check-in)
npm run build            # production build → www/
```

## Firebase setup (going live)

1. **Create a project** at <https://console.firebase.google.com> and upgrade it to the **Blaze** plan (required for Cloud Functions and secrets).
2. **Enable products**: Authentication → *Email/Password*; Firestore (production mode, region `asia-southeast1`); Storage.
3. **Register a Web app** (Project settings → Your apps) and paste its config into `src/environments/environment.prod.ts` (replace every `REPLACE_WITH_…`). Put the project id in `.firebaserc` → `projects.prod`.
4. **Set the badge signing secret** (≥ 32 random chars):
   ```bash
   npx firebase-tools@15 login
   openssl rand -base64 48 | npx firebase-tools@15 functions:secrets:set BADGE_SIGNING_SECRET --project prod --data-file=-
   ```
5. **Deploy rules and functions**:
   ```bash
   npm run deploy:rules
   npm run deploy:functions
   ```
6. **Seed events**: sign in as an admin and add events from *Manage Events*, or import them with your own Admin SDK script (the emulator seed script refuses to run against non-demo projects).
7. **Create the first admin**: sign up in the app as a normal user, then
   ```bash
   gcloud auth application-default login
   cd functions && GCLOUD_PROJECT=<project-id> npm run set-admin -- officer@vits.edu.ph
   ```
   The user signs out and back in to pick up the claim. Further admins can be promoted by an admin via the `setAdminRole` callable (or the same script).
8. *(Recommended)* Enable **App Check** with reCAPTCHA Enterprise, put the site key in `environment.prod.ts` → `appCheckSiteKey`, and set `ENFORCE_APP_CHECK=true` in `functions/.env`.
9. *(Optional)* Host the PWA: `npm run deploy:hosting`.

## Android build

```bash
npm run build
npx cap sync android
npx cap open android   # build / run from Android Studio
```

* Application id: `ph.edu.vits.esync`. Release builds have R8 minification (`android/app/proguard-rules.pro` keeps Capacitor/ML Kit classes) and `allowBackup` disabled.
* The admin scanner uses Google ML Kit (`@capacitor-mlkit/barcode-scanning`) on device and falls back to jsQR in the browser.
* No `google-services.json` is needed (the app uses the Firebase JS SDK).

## CI

`.github/workflows/ci.yml` runs lint, unit tests and the production build for the app; builds and unit-tests the Cloud Functions; and runs the security-rules and callable integration tests against the emulators (Java 21).
