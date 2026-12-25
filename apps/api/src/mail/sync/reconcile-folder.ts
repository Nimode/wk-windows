import { and, desc, eq, inArray } from "drizzle-orm";
import db from "../../database";
import { mailMessageTable } from "../../database/schema";
import { deleteMessages } from "../actions/local-message-changes";
import type { MailFolderRole } from "../folders";
import type { MailImapClient } from "../imap/mail-imap-client";
import { toUidSet } from "../imap/uid-set";
import { MAIL_RECONCILE_MAX_UIDS } from "../limits";
import {
  type FlagUpdate,
  planFlagFetch,
  planFlagUpdates,
  planRemovals,
} from "./plan-reconcile";

type ReconcileInput = {
  accountId: string;
  folder: MailFolderRole;
  uidValidity: number;
  /** Mod-sequence saved by the last run of this mailbox, if any. */
  storedModseq: string | null;
};

export type ReconcileResult = {
  highestModseq: string | null;
  updated: number;
  removed: number;
};

async function fetchFlags(
  client: MailImapClient,
  range: string,
  changedSince: bigint | undefined,
) {
  const flags = new Map<number, ReadonlySet<string>>();
  for await (const message of client.fetch(
    range,
    { uid: true, flags: true },
    changedSince === undefined ? { uid: true } : { uid: true, changedSince },
  )) {
    flags.set(message.uid, message.flags ?? new Set());
  }
  return flags;
}

async function applyFlagUpdates(updates: readonly FlagUpdate[]) {
  // At most four distinct flag combinations: one UPDATE each.
  const byValue = new Map<string, string[]>();
  for (const update of updates) {
    const key = `${update.isRead}:${update.isFlagged}`;
    byValue.set(key, [...(byValue.get(key) ?? []), update.id]);
  }
  for (const [key, ids] of byValue) {
    const [isRead, isFlagged] = key.split(":").map((value) => value === "true");
    await db
      .update(mailMessageTable)
      .set({ isRead, isFlagged })
      .where(inArray(mailMessageTable.id, ids));
  }
}

/**
 * Brings the newest known messages of the open mailbox in line with the
 * server: their \Seen and \Flagged flags, and whether they are still there.
 * Bounded to MAIL_RECONCILE_MAX_UIDS messages and two commands. A failed
 * search never removes anything.
 */
export async function reconcileFolder(
  client: MailImapClient,
  input: ReconcileInput,
): Promise<ReconcileResult> {
  const mailbox = client.mailbox;
  const serverModseq =
    mailbox && mailbox.highestModseq ? String(mailbox.highestModseq) : null;
  const local = await db
    .select({
      id: mailMessageTable.id,
      uid: mailMessageTable.uid,
      isRead: mailMessageTable.isRead,
      isFlagged: mailMessageTable.isFlagged,
    })
    .from(mailMessageTable)
    .where(
      and(
        eq(mailMessageTable.accountId, input.accountId),
        eq(mailMessageTable.folder, input.folder),
        eq(mailMessageTable.uidValidity, input.uidValidity),
      ),
    )
    .orderBy(desc(mailMessageTable.uid))
    .limit(MAIL_RECONCILE_MAX_UIDS);
  if (local.length === 0) {
    return { highestModseq: serverModseq, updated: 0, removed: 0 };
  }

  const range = toUidSet(local.map((row) => row.uid));
  const fetchPlan = planFlagFetch({
    condstore: client.enabled.has("CONDSTORE"),
    storedModseq: input.storedModseq,
    serverModseq,
  });
  let updates: FlagUpdate[] = [];
  if (fetchPlan.kind !== "skip") {
    const flags = await fetchFlags(
      client,
      range,
      fetchPlan.kind === "changedSince" ? fetchPlan.modseq : undefined,
    );
    updates = planFlagUpdates(local, flags);
    await applyFlagUpdates(updates);
  }

  const present = await client.search({ uid: range }, { uid: true });
  const removals = Array.isArray(present) ? planRemovals(local, present) : [];
  await deleteMessages(removals);

  return {
    highestModseq: serverModseq,
    updated: updates.length,
    removed: removals.length,
  };
}
