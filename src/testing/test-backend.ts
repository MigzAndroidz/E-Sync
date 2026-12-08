import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import { AuthBackend } from '../app/core/data/auth-backend';
import { EventBackend } from '../app/core/data/event-backend';
import { InMemoryStore } from '../app/core/data/in-memory/in-memory-store';
import { InMemoryAuthBackend } from '../app/core/data/in-memory/in-memory-auth.backend';
import { InMemoryEventBackend } from '../app/core/data/in-memory/in-memory-event.backend';
import { OFFICIAL_ITLYMPICS_EVENTS } from '../app/core/data/seed/itlympics-events';

export interface TestBackend {
  store: InMemoryStore;
  auth: InMemoryAuthBackend;
  events: InMemoryEventBackend;
  clock: { now: number };
}

/** Fresh in-memory backend (no persistence) seeded with the official events. */
export function createTestBackend(): TestBackend {
  const store = new InMemoryStore({ events: OFFICIAL_ITLYMPICS_EVENTS.map((e) => ({ ...e })) });
  const clock = { now: Date.parse('2026-12-12T01:00:00Z') };
  return {
    store,
    clock,
    auth: new InMemoryAuthBackend(store),
    events: new InMemoryEventBackend(store, () => clock.now)
  };
}

export function provideTestBackend(backend: TestBackend = createTestBackend()): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: InMemoryStore, useValue: backend.store },
    { provide: AuthBackend, useValue: backend.auth },
    { provide: EventBackend, useValue: backend.events }
  ]);
}
