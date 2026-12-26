import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import {
  getVaultKey,
  isVaultUnlocked,
  lockVault,
  onVaultLock,
  requireVaultKey,
  subscribeVaultSession,
  unlockVaultSession,
} from "./vault-session";

afterEach(() => lockVault());

const fakeKey = {} as CryptoKey;

describe("vault session", () => {
  it("holds the key until locked and notifies subscribers", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeVaultSession(listener);
    unlockVaultSession(fakeKey);
    expect(isVaultUnlocked()).toBe(true);
    expect(getVaultKey()).toBe(fakeKey);
    lockVault();
    expect(getVaultKey()).toBeNull();
    expect(() => requireVaultKey()).toThrow();
    expect(listener).toHaveBeenCalledTimes(2);
    unsubscribe();
  });

  it("asks lock handlers to wipe decrypted data on every lock", () => {
    const wipe = vi.fn();
    const stop = onVaultLock(wipe);
    unlockVaultSession(fakeKey);
    lockVault();
    lockVault();
    expect(wipe).toHaveBeenCalledTimes(2);
    stop();
  });

  it("never writes the key to web storage", () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    unlockVaultSession(fakeKey);
    lockVault();
    expect(setItem).not.toHaveBeenCalled();
    setItem.mockRestore();
  });
});
