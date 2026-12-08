import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import { AuthBackend } from './auth-backend';
import { EventBackend } from './event-backend';
import { InMemoryStore } from './in-memory/in-memory-store';
import { InMemoryAuthBackend } from './in-memory/in-memory-auth.backend';
import { InMemoryEventBackend } from './in-memory/in-memory-event.backend';
import { OFFICIAL_ITLYMPICS_EVENTS } from './seed/itlympics-events';
import { environment } from '../../../environments/environment';

/** Local, single-device backend (temporary until the Firebase backend lands). */
export function provideBackend(): EnvironmentProviders {
  const store = new InMemoryStore({}, 'esync_demo_state');
  if (store.value.events.length === 0) {
    store.update((s) => ({ ...s, events: [...OFFICIAL_ITLYMPICS_EVENTS] }));
  }
  const auth = new InMemoryAuthBackend(store);
  if (!environment.production && store.value.accounts.length === 0) {
    // Dev-only demo accounts (stripped from production builds by environment file replacement).
    void auth.createAccount(
      { firstName: 'Demo', lastName: 'Admin', email: 'admin@demo.local', role: 'admin' },
      'demo-admin-pass'
    );
  }
  return makeEnvironmentProviders([
    { provide: InMemoryStore, useValue: store },
    { provide: AuthBackend, useValue: auth },
    { provide: EventBackend, useFactory: () => new InMemoryEventBackend(store) }
  ]);
}
