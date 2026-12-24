export type StoredSyncState = {
  uidValidity: number | null;
  lastSeenUid: number | null;
};

export type MailboxState = {
  uidValidity: number;
  /** Next predicted UID; null when the server did not report it. */
  uidNext: number | null;
};

export type SyncPlan =
  | { kind: "window"; since: Date; validityChanged: boolean }
  | { kind: "incremental"; afterUid: number };

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * A first sync, or one after the server reset UIDVALIDITY, searches the
 * recent window by date. Later syncs fetch UIDs above the last one seen.
 */
export function planSync(
  stored: StoredSyncState,
  mailbox: MailboxState,
  now: Date,
  windowDays: number,
): SyncPlan {
  if (
    stored.uidValidity === null ||
    stored.lastSeenUid === null ||
    stored.uidValidity !== mailbox.uidValidity
  ) {
    return {
      kind: "window",
      since: new Date(now.getTime() - windowDays * DAY_MS),
      validityChanged:
        stored.uidValidity !== null &&
        stored.uidValidity !== mailbox.uidValidity,
    };
  }

  return { kind: "incremental", afterUid: stored.lastSeenUid };
}

/**
 * Oldest first, so a capped run can resume from the highest UID it stored.
 * `n:*` searches always match the newest message, even below `n`.
 */
export function selectUidsToFetch(
  plan: SyncPlan,
  foundUids: readonly number[],
  maxMessages: number,
): { uids: number[]; capped: boolean } {
  const candidates = [...new Set(foundUids)]
    .filter((uid) => plan.kind === "window" || uid > plan.afterUid)
    .sort((a, b) => a - b);

  return {
    uids: candidates.slice(0, maxMessages),
    capped: candidates.length > maxMessages,
  };
}

/**
 * The UID to resume after. A complete run jumps to the server's newest UID
 * so mail outside the first window is never fetched later; an incomplete
 * one resumes after the last message it stored. Null keeps the next run on
 * the date window, for a window run that has no UID to resume from.
 */
export function nextLastSeenUid(input: {
  plan: SyncPlan;
  processedUids: readonly number[];
  complete: boolean;
  uidNext: number | null;
}): number | null {
  const previous = input.plan.kind === "incremental" ? input.plan.afterUid : 0;
  const highestProcessed = Math.max(0, ...input.processedUids);
  const serverHighest = input.complete && input.uidNext ? input.uidNext - 1 : 0;
  const next = Math.max(previous, highestProcessed, serverHighest);

  // UID 0 would make the next search "1:*", reaching past the window.
  return input.plan.kind === "window" && next === 0 ? null : next;
}
