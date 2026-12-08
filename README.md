# E-Sync

ITlympics event registration and QR check-in app for VITS, built with **Ionic 9 + Angular 22 (standalone, signals) + Capacitor 8 + Firebase**.

* **Students** sign up, register for ITlympics events (capacity enforced server-side), see schedule conflicts, and show a **QR pass** (revocable random token on the free Spark plan; rotating, server-signed token on Blaze).
* **Admins / officers** scan passes to check participants in for a specific event, manage rosters and events, and view live analytics.

The backend runs in one of two modes, chosen by `backendMode` in `src/environments/environment*.ts`:

| | **Spark** (free plan, current production) | **Blaze** (pay-as-you-go) |
|---|---|---|
| Registrations / check-in | client Firestore transactions, enforced by `firestore.rules` | Cloud Functions callables (`functions/`) |
| QR badge | random 256-bit token in `badges/{token}`, revocable/reissuable by admins | HMAC-signed token, 5-min expiry, auto-refresh |
| Admin role | `admins/{uid}` document (or the custom claim) | `admin` custom claim |
| Avatars | ≤ 60 KB JPEG data URL on `users/{uid}` | Cloud Storage `avatars/{uid}/avatar.jpg` |
| Deleting an event | admin client deletes registrations/badges/check-ins in batches | `onEventDeleted` function |
| Deploy | `npm run deploy:spark` | `npm run deploy:rules && npm run deploy:functions && npm run deploy:hosting` |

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
│   │   │   ├── spark/spark-ops.ts       # Spark-mode Firestore transactions (also run by the rules tests)
│   │   │   ├── spark-event.backend.ts   # EventBackend for Spark
│   │   │   └── firebase-event.backend.ts# EventBackend for Blaze (callables)
│   │   └── providers.ts          # provideBackend() → picks Spark or Blaze from environment.backendMode
│   ├── services/                 # AuthService, EventService, Feedback (toasts), Native (Capacitor), …
│   ├── scanner/                  # QR scanning (native ML Kit + web jsQR fallback)
│   └── guards/role.guard.ts      # UX-only route guard (security lives in rules/functions)
├── home/                         # sign-in / sign-up
├── pages/student-dashboard/      # page + participant-pass, event-catalog-modal, schedule-modal
├── pages/admin-dashboard/        # page + scanner-modal, roster-modal (roster/events panels), analytics-modal
└── shared/components/            # profile-card
src/testing/                      # in-memory backend test doubles
functions/                        # Cloud Functions (TypeScript): registrations, badge tokens, check-in
firestore.rules, storage.rules    # security rules (one firestore.rules for both modes; storage.rules is Blaze only)
```

**Security model (Blaze mode)**

| Concern | Where it's enforced |
|---|---|
| Who is an admin | Firebase Auth custom claim `admin: true` (set by `functions/scripts/set-admin.ts` or the `setAdminRole` callable). Self sign-up is always a student. |
| Event capacity, duplicates | `registerForEvent` / `adminAddRegistration` callables run a Firestore transaction on `events/{id}.registeredCount`. Clients cannot write `registrations`. |
| Check-in | `checkIn` callable verifies an HMAC-SHA256 badge token (regId, eventId, uid, exp), its expiry, and that it matches the selected event; transactional and idempotent; logged in `checkins/`. |
| Profiles / avatars | Owners can only change `avatarUrl`; avatars live in Storage at `avatars/{uid}/avatar.jpg` (< 1 MB, images only). |

**Firestore collections**: `users/{uid}`, `studentNumbers/{studentNumber}` (unique index + student-number login lookup), `events/{eventId}`, `registrations/{eventId}_{uid}`, `checkins/{registrationId}`, and in Spark mode `admins/{uid}` and `badges/{token}`.

**Offline**: Firestore uses a persistent IndexedDB cache, so events, schedules and rosters load offline. Badge scans made while offline are queued on the admin device and submitted when it reconnects (Blaze: accepted if scanned before the token expired, within 12 h; Spark: accepted unless the badge was revoked meanwhile).

---

## Requirements

* Node.js ≥ 22.12 and npm ≥ 10
* Java 21+ (only for the Firebase emulators / rules tests)
* Android Studio + JDK 21 (for the Android build)

## Local development (emulators, no real Firebase project needed)

```bash
npm ci && npm --prefix functions ci
npm run emulators        # terminal 1 (Spark mode): Auth + Firestore + UI at http://localhost:4000
#   Blaze mode instead: set backendMode: 'blaze' in environment.ts, then
#   cp functions/.secret.local.example functions/.secret.local && npm run emulators:blaze
npm run seed:emulator    # terminal 2: 15 events + demo accounts (dev only)
npm start                # terminal 3: http://localhost:4200 (environment.ts points at the emulators)
```

Demo accounts created by the seed script (emulator only): `admin@demo.local` / `demo-admin-pass`, `student@demo.local` or `20-1234` / `demo-student-pass`.

```bash
npm run lint
npm test                 # app unit tests (Vitest)
npm run functions:test   # Cloud Functions unit tests (token signing/verification, rules)
npm run test:rules       # Firestore/Storage rules tests incl. Spark-mode attacks + races (needs Java; runs the emulators)
npm run test:integration # callable Functions end-to-end on the emulators (capacity races, signed check-in)
npm run build            # production build → www/
```

## Spark plan mode (free, current production)

Production (`environment.prod.ts`) uses `backendMode: 'spark'`: no Cloud Functions, Secret Manager or Cloud Storage, so the project can stay on the free plan.

**How it stays safe without a server**: the app writes registrations, badges and check-ins directly, and `firestore.rules` validates every write:

* a student can create only `registrations/{eventId}_{their uid}` (so no duplicates), and only in the same write that bumps `events/{id}.registeredCount` by exactly +1 without passing `capacity` (cancellations: exactly −1, and not after check-in). Concurrent registrations are serialized by Firestore, so an event can't be over-booked;
* each registration gets a random 256-bit badge token stored in `badges/{token}` (readable only by its owner and admins);
* only admins can mark a registration `Checked-in` or write `checkins/` - an admin is a user with an `admins/{uid}` document, which no client can create;
* avatars are ≤ 60 KB JPEG data URLs on the profile, capped at 90,000 characters by the rules.

**Setup / deploy**

1. Firebase project (free Spark plan): Authentication → *Email/Password* enabled; Firestore in `asia-southeast1`.
2. Web app config in `src/environments/environment.prod.ts`, project id in `.firebaserc` → `prod`.
3. `npx firebase-tools@15 login`, then `npm run deploy:spark` (Firestore rules + indexes, production build, Hosting).
4. **First admin**: sign up in the app, copy the user's UID (Firebase console → Authentication → Users), then Firestore → Data → *Start collection* `admins` → Document ID = that UID → add any field (e.g. `email` = their email) → Save. They sign out and back in. (With Admin credentials you can instead run `GCLOUD_PROJECT=<id> npm --prefix functions run set-admin -- <email>`, which sets both the doc and the claim.)

**Trade-offs vs Blaze**: QR badges don't expire (a screenshot works until an admin revokes/reissues the badge from the roster); business rules live in the security rules instead of server code; avatars are small and stored inline; deleting an event with many registrations is done by the admin's device.

### Switching to Blaze later

1. Upgrade the project to Blaze and enable Storage (`asia-southeast1`).
2. Set `backendMode: 'blaze'` in `environment.prod.ts`.
3. Follow steps 4-5 and 7-9 below (secret, `deploy:rules`, `deploy:functions`, admin claim, hosting). Existing data keeps working: rules accept both the `admins/{uid}` doc and the claim, and Spark registrations are valid for the Functions. Students re-open their pass to get the rotating token.

## Firebase setup (going live on Blaze)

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
