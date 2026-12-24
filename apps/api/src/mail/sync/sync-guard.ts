const inFlight = new Map<string, Promise<unknown>>();

/**
 * Runs at most one task per key. A second caller while one is running joins
 * the running task instead of starting another.
 */
export function runExclusive<T>(
  key: string,
  run: () => Promise<T>,
): Promise<T> {
  const running = inFlight.get(key);
  if (running) return running as Promise<T>;

  const task = Promise.resolve()
    .then(run)
    .finally(() => inFlight.delete(key));
  inFlight.set(key, task);
  return task;
}

export function isRunning(key: string): boolean {
  return inFlight.has(key);
}
