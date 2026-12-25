import { hasFlag } from "../imap/has-flag";

export type LocalFlagRow = {
  id: string;
  uid: number;
  isRead: boolean;
  isFlagged: boolean;
};

export type FlagUpdate = { id: string; isRead: boolean; isFlagged: boolean };

export type FlagFetchPlan =
  | { kind: "skip" }
  | { kind: "changedSince"; modseq: bigint }
  | { kind: "all" };

/**
 * Local rows whose \Seen or \Flagged differ from what the server reported.
 * UIDs the server did not report (unchanged under CHANGEDSINCE, or gone)
 * are left alone here; removals are planned separately.
 */
export function planFlagUpdates(
  local: readonly LocalFlagRow[],
  serverFlags: ReadonlyMap<number, ReadonlySet<string>>,
): FlagUpdate[] {
  const updates: FlagUpdate[] = [];
  for (const row of local) {
    const flags = serverFlags.get(row.uid);
    if (!flags) continue;
    const isRead = hasFlag(flags, "\\Seen");
    const isFlagged = hasFlag(flags, "\\Flagged");
    if (isRead !== row.isRead || isFlagged !== row.isFlagged) {
      updates.push({ id: row.id, isRead, isFlagged });
    }
  }
  return updates;
}

/** Local rows whose UID the server no longer has in this mailbox. */
export function planRemovals(
  local: ReadonlyArray<{ id: string; uid: number }>,
  presentUids: readonly number[],
): string[] {
  const present = new Set(presentUids);
  return local.filter((row) => !present.has(row.uid)).map((row) => row.id);
}

/**
 * With CONDSTORE and a mod-sequence from an earlier run of the same
 * mailbox, only changed messages are fetched, or none when nothing changed.
 * Without either, every known UID's flags are fetched.
 */
export function planFlagFetch(input: {
  condstore: boolean;
  storedModseq: string | null;
  serverModseq: string | null;
}): FlagFetchPlan {
  if (!input.condstore || !input.storedModseq || !input.serverModseq) {
    return { kind: "all" };
  }
  if (!/^\d+$/.test(input.storedModseq) || !/^\d+$/.test(input.serverModseq)) {
    return { kind: "all" };
  }
  const stored = BigInt(input.storedModseq);
  const server = BigInt(input.serverModseq);
  if (server === stored) return { kind: "skip" };
  // A lower value means the mailbox was rebuilt: trust nothing.
  if (server < stored) return { kind: "all" };
  return { kind: "changedSince", modseq: stored };
}
