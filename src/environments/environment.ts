// Development environment. `ng build` (production) swaps this for environment.prod.ts.
// The dev build talks to the local Firebase emulators (`npm run emulators`), so no real keys
// are needed here. "demo-" project ids are special: the emulators accept them offline.
export const environment = {
  production: false,
  /** 'spark' (free plan, no Functions/Storage) or 'blaze' (Cloud Functions + Storage). See README. */
  backendMode: 'spark' as 'spark' | 'blaze',
  useEmulators: true,
  firebase: {
    apiKey: 'demo-api-key',
    authDomain: 'demo-esync.firebaseapp.com',
    projectId: 'demo-esync',
    storageBucket: 'demo-esync.appspot.com',
    messagingSenderId: '000000000000',
    appId: '1:000000000000:web:0000000000000000000000'
  },
  firebaseFunctionsRegion: 'asia-southeast1',
  /** reCAPTCHA Enterprise site key for App Check (optional; leave empty to disable). */
  appCheckSiteKey: ''
};
