import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import { environment } from '../../../environments/environment';
import { AuthBackend } from './auth-backend';
import { EventBackend } from './event-backend';
import { createFirebase, FIREBASE } from './firebase/firebase-app';
import { FirebaseAuthBackend } from './firebase/firebase-auth.backend';
import { FirebaseEventBackend } from './firebase/firebase-event.backend';
import { SparkEventBackend } from './firebase/spark-event.backend';

/**
 * Firebase-backed data layer. `environment.backendMode` picks the event backend:
 * 'spark' = rules-enforced client transactions (free plan), 'blaze' = Cloud Functions callables.
 */
export function provideBackend(): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: FIREBASE, useFactory: () => createFirebase(environment) },
    { provide: AuthBackend, useClass: FirebaseAuthBackend },
    {
      provide: EventBackend,
      useClass: environment.backendMode === 'blaze' ? FirebaseEventBackend : SparkEventBackend
    }
  ]);
}
