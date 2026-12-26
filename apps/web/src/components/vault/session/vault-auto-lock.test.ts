import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { VAULT_IDLE_LOCK_MS, watchVaultActivity } from "./vault-auto-lock";

function setVisibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => state,
  });
  document.dispatchEvent(new Event("visibilitychange"));
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  setVisibility("visible");
});

describe("watchVaultActivity", () => {
  it("locks after five minutes without activity", () => {
    const onLock = vi.fn();
    const stop = watchVaultActivity({ onLock });
    expect(VAULT_IDLE_LOCK_MS).toBe(300_000);
    vi.advanceTimersByTime(VAULT_IDLE_LOCK_MS - 1);
    expect(onLock).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onLock).toHaveBeenCalledTimes(1);
    stop();
  });

  it("restarts the countdown on activity", () => {
    const onLock = vi.fn();
    const stop = watchVaultActivity({ onLock });
    vi.advanceTimersByTime(4 * 60_000);
    window.dispatchEvent(new KeyboardEvent("keydown"));
    vi.advanceTimersByTime(4 * 60_000);
    expect(onLock).not.toHaveBeenCalled();
    vi.advanceTimersByTime(60_000);
    expect(onLock).toHaveBeenCalledTimes(1);
    stop();
  });

  it("locks when the page is hidden", () => {
    const onLock = vi.fn();
    const stop = watchVaultActivity({ onLock });
    setVisibility("visible");
    expect(onLock).not.toHaveBeenCalled();
    setVisibility("hidden");
    expect(onLock).toHaveBeenCalledTimes(1);
    stop();
  });

  it("stops watching once cleaned up", () => {
    const onLock = vi.fn();
    watchVaultActivity({ onLock })();
    setVisibility("hidden");
    vi.advanceTimersByTime(VAULT_IDLE_LOCK_MS * 2);
    expect(onLock).not.toHaveBeenCalled();
  });
});
