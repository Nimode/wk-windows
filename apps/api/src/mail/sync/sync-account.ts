import { eq } from "drizzle-orm";
import db from "../../database";
import { mailAccountTable } from "../../database/schema";
import { getMailSettings } from "../controllers/get-mail-settings";
import {
  type FolderState,
  loadFolderStates,
  replaceTrashFolder,
  saveFolderState,
} from "../folder-state";
import { INBOX_PATH, MAIL_FOLDER_ROLES, type MailFolderRole } from "../folders";
import {
  describeImapError,
  type MailErrorDescription,
} from "../imap/describe-imap-error";
import type { MailImapClient } from "../imap/mail-imap-client";
import { resolveTrashPath } from "../imap/resolve-trash-folder";
import { withAccountClient } from "../imap/with-account-client";
import { MAIL_SYNC_RUN_BUDGET_MS } from "../limits";
import { seedReadFlags } from "./seed-read-flags";
import { setSyncBacklog } from "./sync-backlog";
import {
  type FolderProgress,
  initialFolderProgress,
  syncFolder,
} from "./sync-folder";
import { runExclusive } from "./sync-guard";

type MailAccountRow = typeof mailAccountTable.$inferSelect;

export type SyncOutcome =
  | { status: "ok"; stored: number; capped: boolean }
  | { status: "error"; stored: number; error: MailErrorDescription }
  | { status: "missing" };

export type SyncOptions = {
  /** Mailboxes to sync, INBOX and Trash by default. */
  roles?: readonly MailFolderRole[];
};

type RunTotals = { stored: number; complete: boolean };

async function saveProgress(
  accountId: string,
  role: MailFolderRole,
  path: string,
  progress: FolderProgress,
) {
  await saveFolderState(accountId, role, path, {
    uidValidity: progress.uidValidity,
    lastSeenUid: progress.lastSeenUid,
    highestModseq: progress.highestModseq,
    flagsSyncedAt: progress.flagsSyncedAt,
  });
}

async function syncOneFolder(
  client: MailImapClient,
  account: MailAccountRow,
  role: MailFolderRole,
  path: string,
  state: FolderState | undefined,
  startedAt: number,
  totals: RunTotals,
) {
  const progress = initialFolderProgress(state);
  try {
    await syncFolder(
      client,
      { account, role, path, state, startedAt },
      progress,
    );
  } finally {
    totals.stored += progress.stored;
    if (!progress.complete) totals.complete = false;
    // Keep what was stored; the next run resumes after it.
    await saveProgress(account.id, role, path, progress).catch(() => {});
  }
}

async function maybeSeedReadFlags(
  client: MailImapClient,
  account: MailAccountRow,
  state: FolderState | undefined,
) {
  if (!state?.uidValidity || state.flagsSyncedAt) return;
  if (!(await getMailSettings(account.userId)).syncReadOnOpen) return;
  try {
    await seedReadFlags(client, account.id, state.uidValidity);
  } catch (cause) {
    const error = describeImapError(cause);
    console.warn(
      `mail: could not mark earlier read mail of account ${account.id} as read (${error.code}): ${error.message}`,
    );
  }
}

/**
 * Trash is optional: an account without one simply has no trash view. A
 * cached path the server no longer opens is discovered again.
 */
async function syncTrash(
  client: MailImapClient,
  account: MailAccountRow,
  state: FolderState | undefined,
  startedAt: number,
  totals: RunTotals,
) {
  const path = state?.path ?? (await resolveTrashPath(client));
  if (!path) return;
  try {
    await syncOneFolder(
      client,
      account,
      "trash",
      path,
      state,
      startedAt,
      totals,
    );
  } catch (cause) {
    if (!client.usable) throw cause;
    const fresh = await resolveTrashPath(client);
    if (fresh === path) throw cause;
    await replaceTrashFolder(account.id, fresh);
    // The new folder is synced from scratch on the next run.
    totals.complete = false;
  }
}

async function saveOutcome(
  accountId: string,
  error: MailErrorDescription | null,
) {
  await db
    .update(mailAccountTable)
    .set({
      lastSyncAt: new Date(),
      lastSyncStatus: error ? "error" : "ok",
      lastSyncErrorCode: error?.code ?? null,
      lastSyncError: error?.message || null,
    })
    .where(eq(mailAccountTable.id, accountId));
}

async function runSync(
  accountId: string,
  roles: readonly MailFolderRole[],
): Promise<SyncOutcome> {
  const [account] = await db
    .select()
    .from(mailAccountTable)
    .where(eq(mailAccountTable.id, accountId))
    .limit(1);
  if (!account) return { status: "missing" };

  const states = await loadFolderStates([account.id]);
  const stateOf = (role: MailFolderRole) =>
    states.find((state) => state.role === role);
  const totals: RunTotals = { stored: 0, complete: true };
  const startedAt = Date.now();

  try {
    await withAccountClient(account, async (client) => {
      for (const role of roles) {
        if (Date.now() - startedAt > MAIL_SYNC_RUN_BUDGET_MS) {
          totals.complete = false;
          break;
        }
        if (role === "inbox") {
          await maybeSeedReadFlags(client, account, stateOf("inbox"));
          await syncOneFolder(
            client,
            account,
            "inbox",
            INBOX_PATH,
            stateOf("inbox"),
            startedAt,
            totals,
          );
        } else {
          await syncTrash(client, account, stateOf("trash"), startedAt, totals);
        }
      }
    });
    await saveOutcome(account.id, null);
    setSyncBacklog(account.id, !totals.complete);
    return { status: "ok", stored: totals.stored, capped: !totals.complete };
  } catch (cause) {
    const error = describeImapError(cause);
    console.warn(
      `mail: sync of account ${account.id} failed (${error.code}): ${error.message}`,
    );
    setSyncBacklog(account.id, false);
    await saveOutcome(account.id, error).catch(() => {});
    return { status: "error", stored: totals.stored, error };
  }
}

/**
 * Syncs one account's INBOX and Trash: new mail, then flags and removals of
 * known mail. Concurrent calls for an account share a run.
 */
export function syncMailAccount(
  accountId: string,
  { roles = MAIL_FOLDER_ROLES }: SyncOptions = {},
): Promise<SyncOutcome> {
  return runExclusive(accountId, () => runSync(accountId, roles));
}
