/**
 * Tiny external store with localStorage persistence, built for
 * React's `useSyncExternalStore`.
 *
 * - The server (and hydration) always sees `initial`, so markup never mismatches.
 * - On the client the saved value is read lazily on first access.
 * - Every dispatch is written back; other tabs are kept in sync via the
 *   `storage` event.
 *
 * Components whose first render depends on the saved value should be
 * rendered browser-only (`use(browser())` inside `<Suspense>`), so that they
 * never flash the default state.
 */

export interface PersistedStore<S, A> {
  getState: () => S;
  getServerState: () => S;
  dispatch: (action: A) => void;
  subscribe: (listener: () => void) => () => void;
}

interface Options<S, A> {
  key: string;
  version: number;
  initial: S;
  reducer: (state: S, action: A) => S;
  /** Turn whatever was stored into a valid state, or return null to discard it. */
  revive: (raw: unknown) => S | null;
}

interface Envelope {
  v: number;
  state: unknown;
}

export function createPersistedStore<S, A>({ key, version, initial, reducer, revive }: Options<S, A>): PersistedStore<S, A> {
  const isBrowser = typeof window !== 'undefined';
  let state = initial;
  let loaded = false;
  const listeners = new Set<() => void>();

  function read(): S {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) return initial;
      const parsed = JSON.parse(raw) as Envelope;
      if (!parsed || parsed.v !== version) return initial;
      return revive(parsed.state) ?? initial;
    } catch {
      return initial;
    }
  }

  function write(next: S) {
    try {
      window.localStorage.setItem(key, JSON.stringify({ v: version, state: next } satisfies Envelope));
    } catch {
      // Quota exceeded / private mode: keep working in memory.
    }
  }

  function ensureLoaded() {
    if (!loaded && isBrowser) {
      state = read();
      loaded = true;
    }
  }

  function emit() {
    for (const l of listeners) l();
  }

  function onStorage(e: StorageEvent) {
    if (e.key !== key) return;
    state = read();
    loaded = true;
    emit();
  }

  return {
    getState() {
      ensureLoaded();
      return state;
    },
    getServerState() {
      return initial;
    },
    dispatch(action) {
      ensureLoaded();
      const next = reducer(state, action);
      if (next === state) return;
      state = next;
      if (isBrowser) write(next);
      emit();
    },
    subscribe(listener) {
      listeners.add(listener);
      if (listeners.size === 1 && isBrowser) window.addEventListener('storage', onStorage);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0 && isBrowser) window.removeEventListener('storage', onStorage);
      };
    },
  };
}

/* Small helpers for `revive` functions. */

export function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
