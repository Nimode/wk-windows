import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render } from "@testing-library/react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { vaultQueryKeys } from "@/hooks/queries/vault/vault-query-keys";
import { VAULT_IDLE_LOCK_MS } from "./vault-auto-lock";
import { VaultLockWatcher } from "./vault-lock-watcher";
import {
  isVaultUnlocked,
  lockVault,
  unlockVaultSession,
} from "./vault-session";

const key = {} as CryptoKey;

function setVisibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => state,
  });
  document.dispatchEvent(new Event("visibilitychange"));
}

function renderWatcher() {
  const queryClient = new QueryClient();
  queryClient.setQueryData(vaultQueryKeys.entryList("w1"), { items: [] });
  const view = render(
    <QueryClientProvider client={queryClient}>
      <VaultLockWatcher />
    </QueryClientProvider>,
  );
  return { queryClient, ...view };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  lockVault();
  setVisibility("visible");
  vi.useRealTimers();
});

describe("VaultLockWatcher", () => {
  it("locks after five idle minutes and drops cached entry lists", () => {
    const { queryClient } = renderWatcher();
    act(() => unlockVaultSession(key));
    act(() => vi.advanceTimersByTime(VAULT_IDLE_LOCK_MS - 1000));
    expect(isVaultUnlocked()).toBe(true);
    act(() => vi.advanceTimersByTime(1000));
    expect(isVaultUnlocked()).toBe(false);
    expect(
      queryClient.getQueryData(vaultQueryKeys.entryList("w1")),
    ).toBeUndefined();
  });

  it("locks when the window is hidden, e.g. sent to the tray", () => {
    renderWatcher();
    act(() => unlockVaultSession(key));
    act(() => setVisibility("hidden"));
    expect(isVaultUnlocked()).toBe(false);
  });

  it("locks when the signed-in area unmounts", () => {
    const { unmount } = renderWatcher();
    act(() => unlockVaultSession(key));
    unmount();
    expect(isVaultUnlocked()).toBe(false);
  });
});
