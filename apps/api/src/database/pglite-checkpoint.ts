import type { PGlite } from "@electric-sql/pglite";

// The desktop app now keeps running in the tray, so Windows may end it at
// shutdown before a clean close. Regular checkpoints bound what that loses.
const CHECKPOINT_INTERVAL_MS = 5 * 60 * 1000;

let timer: ReturnType<typeof setInterval> | undefined;

export function startPgliteCheckpoints(getClient: () => PGlite | undefined) {
  if (timer) return;
  timer = setInterval(() => {
    getClient()
      ?.exec("CHECKPOINT;")
      .catch((error: unknown) => {
        console.warn("Periodic PGlite checkpoint failed:", error);
      });
  }, CHECKPOINT_INTERVAL_MS);
  // Never keep the process alive just for this.
  timer.unref?.();
}

export function stopPgliteCheckpoints() {
  if (timer) clearInterval(timer);
  timer = undefined;
}
