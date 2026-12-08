// Production environment.
// Firebase web app "E-Sync Web" in project e-sync-e0bf3
// (Firebase console → Project settings → Your apps → Web app → SDK setup and configuration).
// These values are public identifiers, not secrets; access is enforced by firestore.rules,
// storage.rules and the Cloud Functions. Never put service-account keys or the badge HMAC
// secret in this file.
export const environment = {
  production: true,
  /**
   * 'spark': free plan (no Cloud Functions / Storage) - rules-enforced client transactions.
   * 'blaze': Cloud Functions callables + signed rotating badges + Storage avatars. See README.
   */
  backendMode: 'spark' as 'spark' | 'blaze',
  useEmulators: false,
  firebase: {
    apiKey: 'AIzaSyDFZAo2IQTEZMZe7pyibuFi_xeokCfCxoo',
    authDomain: 'e-sync-e0bf3.firebaseapp.com',
    projectId: 'e-sync-e0bf3',
    storageBucket: 'e-sync-e0bf3.firebasestorage.app',
    messagingSenderId: '749103779224',
    appId: '1:749103779224:web:5a3aab196ccba540606fed'
  },
  firebaseFunctionsRegion: 'asia-southeast1',
  /** reCAPTCHA Enterprise site key for App Check (recommended in production). */
  appCheckSiteKey: ''
};
