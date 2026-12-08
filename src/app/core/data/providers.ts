import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import { environment } from '../../../environments/environment';
import { AuthBackend } from './auth-backend';
import { EventBackend } from './event-backend';
import { createFirebase, FIREBASE } from './firebase/firebase-app';
import { FirebaseAuthBackend } from './firebase/firebase-auth.backend';
import { FirebaseEventBackend } from './firebase/firebase-event.backend';

/** Firebase-backed data layer (Auth, Firestore w/ offline cache, Functions, Storage). */
export function provideBackend(): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: FIREBASE, useFactory: () => createFirebase(environment) },
    { provide: AuthBackend, useClass: FirebaseAuthBackend },
    { provide: EventBackend, useClass: FirebaseEventBackend }
  ]);
}
