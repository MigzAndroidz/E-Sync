import { FirebaseApp, initializeApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import {
  Auth,
  connectAuthEmulator,
  indexedDBLocalPersistence,
  browserLocalPersistence,
  initializeAuth
} from 'firebase/auth';
import {
  connectFirestoreEmulator,
  Firestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager
} from 'firebase/firestore';
import { connectFunctionsEmulator, Functions, getFunctions } from 'firebase/functions';
import type { FirebaseStorage } from 'firebase/storage';
import { InjectionToken } from '@angular/core';

/**
 * 'spark': free plan, no Cloud Functions/Storage; rules-enforced client transactions.
 * 'blaze': Cloud Functions callables, HMAC-signed rotating badges, Storage avatars.
 */
export type BackendMode = 'spark' | 'blaze';

export interface FirebaseEnvironment {
  production: boolean;
  backendMode: BackendMode;
  useEmulators: boolean;
  firebase: Record<string, string>;
  firebaseFunctionsRegion: string;
  appCheckSiteKey: string;
}

export interface FirebaseServices {
  mode: BackendMode;
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  functions: Functions;
  /** Storage is lazy-loaded (only needed for avatar uploads) to keep the initial bundle small. */
  storage: () => Promise<FirebaseStorage>;
}

export const FIREBASE = new InjectionToken<FirebaseServices>('FirebaseServices');

export function createFirebase(env: FirebaseEnvironment): FirebaseServices {
  if (env.production && Object.values(env.firebase).some((v) => v.startsWith('REPLACE_WITH'))) {
    console.error(
      'Firebase is not configured: fill in src/environments/environment.prod.ts (see README → Firebase setup).'
    );
  }
  const app = initializeApp(env.firebase);

  if (env.appCheckSiteKey && !env.useEmulators) {
    initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(env.appCheckSiteKey),
      isTokenAutoRefreshEnabled: true
    });
  }

  // initializeAuth (not getAuth) avoids loading popup/redirect code that breaks in Capacitor WebViews.
  const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });

  // Offline-first: Firestore keeps an IndexedDB cache and queues writes while offline.
  const db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
  });
  const functions = getFunctions(app, env.firebaseFunctionsRegion);
  let storagePromise: Promise<FirebaseStorage> | null = null;
  const storage = () =>
    (storagePromise ??= import('firebase/storage').then(({ getStorage, connectStorageEmulator }) => {
      const s = getStorage(app);
      if (env.useEmulators) connectStorageEmulator(s, emulatorHost(), 9199);
      return s;
    }));

  if (env.useEmulators) {
    const host = emulatorHost();
    connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
    connectFirestoreEmulator(db, host, 8080);
    if (env.backendMode === 'blaze') connectFunctionsEmulator(functions, host, 5001);
  }
  return { mode: env.backendMode, app, auth, db, functions, storage };
}

function emulatorHost(): string {
  return typeof location !== 'undefined' && location.hostname ? location.hostname : '127.0.0.1';
}
