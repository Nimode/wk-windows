/** Constant for now; the setting can become configurable later. */
export const VAULT_IDLE_LOCK_MS = 5 * 60 * 1000;

const ACTIVITY_EVENTS = [
  "pointerdown",
  "pointermove",
  "keydown",
  "wheel",
  "touchstart",
  "scroll",
] as const;

type AutoLockOptions = {
  onLock: () => void;
  timeoutMs?: number;
  target?: Window;
  doc?: Document;
};

/**
 * Locks after `timeoutMs` without activity in the app, and as soon as the
 * page is hidden (minimized, another tab, or WK hidden to the tray).
 * Activity only records a time; one timer checks it, so pointer moves stay cheap.
 */
export function watchVaultActivity({
  onLock,
  timeoutMs = VAULT_IDLE_LOCK_MS,
  target = window,
  doc = document,
}: AutoLockOptions) {
  let lastActivity = Date.now();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const schedule = (delay: number) => {
    timer = setTimeout(check, delay);
  };
  const check = () => {
    const idle = Date.now() - lastActivity;
    if (idle >= timeoutMs) onLock();
    else schedule(timeoutMs - idle);
  };
  const onActivity = () => {
    lastActivity = Date.now();
  };
  const onVisibility = () => {
    if (doc.visibilityState === "hidden") onLock();
  };

  for (const name of ACTIVITY_EVENTS) {
    target.addEventListener(name, onActivity, { passive: true, capture: true });
  }
  doc.addEventListener("visibilitychange", onVisibility);
  schedule(timeoutMs);

  return () => {
    clearTimeout(timer);
    for (const name of ACTIVITY_EVENTS) {
      target.removeEventListener(name, onActivity, { capture: true });
    }
    doc.removeEventListener("visibilitychange", onVisibility);
  };
}
