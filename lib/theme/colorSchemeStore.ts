import * as SecureStore from 'expo-secure-store';

const KEY = 'askadza.themeOverride';

type Scheme = 'light' | 'dark';
type Listener = (scheme: Scheme | null) => void;

let override: Scheme | null = null;
let hydrated = false;
let hydrating: Promise<void> | null = null;
const listeners = new Set<Listener>();

// SecureStore must never run at module load / render time — Metro's static web output
// renders routes server-side (Node), where SecureStore's web shim isn't functional and
// crashes the whole dev server. Hydration is deferred to the first subscribe(), which only
// ever happens from a useEffect (client-only, post-mount).
function hydrate(): Promise<void> {
  if (hydrated) return Promise.resolve();
  if (!hydrating) {
    hydrating = SecureStore.getItemAsync(KEY)
      .then((stored) => {
        if (stored === 'light' || stored === 'dark') {
          override = stored;
          listeners.forEach((listener) => listener(override));
        }
      })
      .catch(() => {})
      .finally(() => {
        hydrated = true;
      });
  }
  return hydrating;
}

export function getColorSchemeOverride(): Scheme | null {
  return override;
}

export function subscribeColorSchemeOverride(listener: Listener): () => void {
  listeners.add(listener);
  hydrate();
  return () => listeners.delete(listener);
}

export async function setColorSchemeOverride(scheme: Scheme | null): Promise<void> {
  override = scheme;
  hydrated = true;
  listeners.forEach((listener) => listener(scheme));
  if (scheme) await SecureStore.setItemAsync(KEY, scheme);
  else await SecureStore.deleteItemAsync(KEY);
}
