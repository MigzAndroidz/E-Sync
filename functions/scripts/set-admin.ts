/**
 * Grants (or revokes) admin for an existing Firebase Auth user: sets the `admin` custom claim
 * (Blaze mode) AND the `admins/{uid}` document (Spark mode), so it works in either mode.
 *
 * Production:
 *   gcloud auth application-default login           # or GOOGLE_APPLICATION_CREDENTIALS=service-account.json
 *   GCLOUD_PROJECT=<your-project-id> npm run set-admin -- officer@vits.edu.ph
 *   GCLOUD_PROJECT=<your-project-id> npm run set-admin -- officer@vits.edu.ph --revoke
 *
 * Emulator:
 *   FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 \
 *   GCLOUD_PROJECT=demo-esync npm run set-admin -- admin@demo.local
 *
 * The user must sign out/in (or wait up to 1h) for the new claim to reach their ID token.
 */
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

async function main() {
  const [email, flag] = process.argv.slice(2);
  if (!email) {
    console.error('Usage: npm run set-admin -- <email> [--revoke]');
    process.exit(1);
  }
  const admin = flag !== '--revoke';
  initializeApp({ projectId: process.env.GCLOUD_PROJECT });
  const user = await getAuth().getUserByEmail(email.toLowerCase());
  await getAuth().setCustomUserClaims(user.uid, { ...(user.customClaims ?? {}), admin });
  const db = getFirestore();
  await db.collection('users').doc(user.uid).set({ role: admin ? 'admin' : 'student' }, { merge: true });
  if (admin) await db.collection('admins').doc(user.uid).set({ email: user.email ?? email, createdAt: new Date().toISOString() });
  else await db.collection('admins').doc(user.uid).delete();
  console.log(`${admin ? 'Granted' : 'Revoked'} admin for ${email} (uid ${user.uid}).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
