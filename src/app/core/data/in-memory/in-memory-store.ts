import { BehaviorSubject } from 'rxjs';
import { AppUser, EsyncEvent, Registration } from '../../models';

export interface StoredAccount {
  user: AppUser;
  passwordHash: string;
}

export interface InMemoryState {
  accounts: StoredAccount[];
  events: EsyncEvent[];
  registrations: Registration[];
  sessionUid: string | null;
}

const EMPTY: InMemoryState = { accounts: [], events: [], registrations: [], sessionUid: null };

/**
 * Tiny reactive store backing the in-memory backends (unit tests / offline demo).
 * NOT a security boundary — the real backend is Firebase (see FirebaseAuthBackend).
 */
export class InMemoryStore {
  readonly state$: BehaviorSubject<InMemoryState>;

  constructor(
    initial: Partial<InMemoryState> = {},
    private readonly persistKey?: string
  ) {
    this.state$ = new BehaviorSubject<InMemoryState>({ ...EMPTY, ...this.load(), ...initial });
  }

  get value(): InMemoryState {
    return this.state$.value;
  }

  update(mutator: (s: InMemoryState) => InMemoryState): void {
    const next = mutator(this.state$.value);
    this.state$.next(next);
    if (this.persistKey) {
      try {
        localStorage.setItem(this.persistKey, JSON.stringify(next));
      } catch (err) {
        throw new Error('Local storage is full or unavailable; changes were not saved.', { cause: err });
      }
    }
  }

  private load(): Partial<InMemoryState> {
    if (!this.persistKey || typeof localStorage === 'undefined') return {};
    try {
      const raw = localStorage.getItem(this.persistKey);
      return raw ? (JSON.parse(raw) as InMemoryState) : {};
    } catch {
      return {};
    }
  }
}

export async function hashPassword(password: string): Promise<string> {
  const data = new TextEncoder().encode(`esync-demo:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}
