// The unlocked vault key lives only in this module's memory: never in
// localStorage, sessionStorage, IndexedDB or the query cache. A reload, a
// lock or signing out drops it.

type Listener = () => void;

let vaultKey: CryptoKey | null = null;
const listeners = new Set<Listener>();
const lockHandlers = new Set<Listener>();

function notify() {
  for (const listener of listeners) listener();
}

export function unlockVaultSession(key: CryptoKey) {
  vaultKey = key;
  notify();
}

/** Drops the key and tells every holder of decrypted values to wipe them. */
export function lockVault() {
  const wasUnlocked = vaultKey !== null;
  vaultKey = null;
  for (const handler of lockHandlers) handler();
  if (wasUnlocked) notify();
}

export function getVaultKey(): CryptoKey | null {
  return vaultKey;
}

export function isVaultUnlocked(): boolean {
  return vaultKey !== null;
}

export function subscribeVaultSession(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Runs on every lock, even when already locked. */
export function onVaultLock(handler: Listener) {
  lockHandlers.add(handler);
  return () => {
    lockHandlers.delete(handler);
  };
}

/** The key, or an error when the vault locked in the meantime. */
export function requireVaultKey(): CryptoKey {
  if (!vaultKey) throw new Error("The vault is locked");
  return vaultKey;
}
