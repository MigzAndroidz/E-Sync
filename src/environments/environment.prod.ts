// Production environment.
// >>> REPLACE the placeholders below with your Firebase web app config <<<
// (Firebase console → Project settings → Your apps → Web app → SDK setup and configuration).
// These values are public identifiers, not secrets; access is enforced by firestore.rules,
// storage.rules and the Cloud Functions. Never put service-account keys or the badge HMAC
// secret in this file.
export const environment = {
  production: true,
  useEmulators: false,
  firebase: {
    apiKey: 'REPLACE_WITH_FIREBASE_API_KEY',
    authDomain: 'REPLACE_WITH_PROJECT_ID.firebaseapp.com',
    projectId: 'REPLACE_WITH_PROJECT_ID',
    storageBucket: 'REPLACE_WITH_PROJECT_ID.firebasestorage.app',
    messagingSenderId: 'REPLACE_WITH_SENDER_ID',
    appId: 'REPLACE_WITH_APP_ID'
  },
  firebaseFunctionsRegion: 'asia-southeast1',
  /** reCAPTCHA Enterprise site key for App Check (recommended in production). */
  appCheckSiteKey: ''
};
