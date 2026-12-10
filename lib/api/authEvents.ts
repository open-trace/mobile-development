// Small pub/sub so the fetch-level client (no React context available) can tell
// SessionContext about a 401 without a circular import between the two.
type Listener = () => void;

const listeners = new Set<Listener>();

export function onUnauthorized(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function emitUnauthorized(): void {
  for (const listener of listeners) listener();
}

// 403 COUNTRY_REQUIRED / ONBOARDING_REQUIRED and 402, from any request
export type Gate = 'country' | 'onboarding' | 'subscription';
type GateListener = (gate: Gate) => void;

const gateListeners = new Set<GateListener>();

export function onGateBlocked(listener: GateListener): () => void {
  gateListeners.add(listener);
  return () => gateListeners.delete(listener);
}

export function emitGateBlocked(gate: Gate): void {
  for (const listener of gateListeners) listener(gate);
}
