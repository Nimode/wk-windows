import { and, eq, inArray } from "drizzle-orm";
import db from "../../database";
import { mailAccountTable, mailMessageTable } from "../../database/schema";
import type { ActionRow, FolderGroup } from "../actions/group-targets";
import { groupActionTargets } from "../actions/group-targets";
import {
  deleteMessages,
  patchMessageFlags,
  relocateMessages,
  restoreMessageFlags,
} from "../actions/local-message-changes";
import {
  actionAppliesTo,
  localFlagPatch,
  type MailMessageAction,
  moveDestination,
} from "../actions/message-action";
import { planMovedRows } from "../actions/plan-moved-rows";
import {
  type GroupResult,
  runAccountAction,
} from "../actions/run-account-action";
import {
  loadFolderStates,
  replaceTrashFolder,
  saveFolderState,
} from "../folder-state";
import type { MailFolderRole } from "../folders";
import {
  describeImapError,
  type MailErrorCode,
  type MailErrorDescription,
} from "../imap/describe-imap-error";
import { MailOperationError } from "../imap/mail-operation-error";
import { withAccountClient } from "../imap/with-account-client";
import { MAIL_SYNC_CONCURRENCY } from "../limits";
import { requestFolderSync } from "../sync/request-folder-sync";
import { isLoginRejected } from "../sync/is-account-due";
import { runWithConcurrency } from "../sync/run-with-concurrency";
import { getMailSettings } from "./get-mail-settings";

export type MailActionOutcome = {
  accountId: string;
  folder: MailFolderRole;
  ok: boolean;
  count: number;
  errorCode: MailErrorCode | null;
  message: string | null;
};

export type MailActionResult = {
  outcomes: MailActionOutcome[];
  /** Messages whose change was rolled back. */
  failedIds: string[];
  /** Ids that are not the user's, unknown, or not valid for the action. */
  skipped: number;
};

type AccountRow = typeof mailAccountTable.$inferSelect;

async function loadRows(userId: string, ids: readonly string[]) {
  if (ids.length === 0) return [];
  return db
    .select({
      id: mailMessageTable.id,
      accountId: mailMessageTable.accountId,
      folder: mailMessageTable.folder,
      uid: mailMessageTable.uid,
      uidValidity: mailMessageTable.uidValidity,
      isRead: mailMessageTable.isRead,
      isFlagged: mailMessageTable.isFlagged,
    })
    .from(mailMessageTable)
    .where(
      and(
        eq(mailMessageTable.userId, userId),
        inArray(mailMessageTable.id, [...ids]),
      ),
    );
}

async function loadAccounts(userId: string, ids: readonly string[]) {
  if (ids.length === 0) return new Map<string, AccountRow>();
  const rows = await db
    .select()
    .from(mailAccountTable)
    .where(
      and(
        eq(mailAccountTable.userId, userId),
        inArray(mailAccountTable.id, [...ids]),
      ),
    );
  return new Map(rows.map((row) => [row.id, row]));
}

function outcome(
  accountId: string,
  group: FolderGroup,
  error: MailErrorDescription | null,
): MailActionOutcome {
  return {
    accountId,
    folder: group.folder,
    ok: !error,
    count: group.rows.length,
    errorCode: error?.code ?? null,
    message: error?.message || null,
  };
}

/** A paused login is not retried by actions either; the user must fix it. */
function refuseRejectedLogin(account: AccountRow) {
  if (isLoginRejected(account.lastSyncErrorCode)) {
    throw new MailOperationError(
      account.lastSyncErrorCode as MailErrorCode,
      account.lastSyncError ?? "",
    );
  }
}

/**
 * Applies an action to the user's messages: the local state changes first,
 * then the mail server, one connection per account and one command per
 * mailbox; whatever the server refuses is rolled back. Ids of other users
 * are skipped as if they did not exist. Marking mail read because it was
 * `opened` only changes WK when the user turned sync-on-open off.
 */
export async function applyMailMessageAction(
  userId: string,
  action: MailMessageAction,
  ids: readonly string[],
  { opened = false }: { opened?: boolean } = {},
): Promise<MailActionResult> {
  const unique = [...new Set(ids)];
  const rows: ActionRow[] = (await loadRows(userId, unique)).filter((row) =>
    actionAppliesTo(action, row.folder),
  );
  const result: MailActionResult = {
    outcomes: [],
    failedIds: [],
    skipped: unique.length - rows.length,
  };
  const patch = localFlagPatch(action);
  if (patch) {
    await patchMessageFlags(
      rows.map((row) => row.id),
      patch,
    );
  }
  const groups = groupActionTargets(rows);

  const syncToServer =
    !opened ||
    action !== "markRead" ||
    (await getMailSettings(userId)).syncReadOnOpen;
  if (!syncToServer && patch) {
    for (const account of groups) {
      for (const group of account.folders) {
        result.outcomes.push(outcome(account.accountId, group, null));
      }
    }
    return result;
  }

  const accounts = await loadAccounts(
    userId,
    groups.map((group) => group.accountId),
  );
  const states = await loadFolderStates([...accounts.keys()]);
  const destination = moveDestination(action);

  const fail = async (
    accountId: string,
    group: FolderGroup,
    error: MailErrorDescription,
  ) => {
    if (patch) await restoreMessageFlags(group.rows, patch);
    result.failedIds.push(...group.rows.map((row) => row.id));
    result.outcomes.push(outcome(accountId, group, error));
  };

  await runWithConcurrency(groups, MAIL_SYNC_CONCURRENCY, async (target) => {
    const account = accounts.get(target.accountId);
    const accountStates = states.filter(
      (state) => state.accountId === target.accountId,
    );
    const trashState = accountStates.find((state) => state.role === "trash");
    let results: GroupResult[];
    let trashChanged = false;

    try {
      if (!account) throw new MailOperationError("unknown", "Account missing");
      refuseRejectedLogin(account);
      const run = await withAccountClient(account, (client) =>
        runAccountAction(
          client,
          action,
          trashState?.path ?? null,
          target.folders,
        ),
      );
      results = run.results;
      if (run.trashPath && run.trashPath !== (trashState?.path ?? null)) {
        trashChanged = true;
        if (trashState)
          await replaceTrashFolder(target.accountId, run.trashPath);
        else
          await saveFolderState(target.accountId, "trash", run.trashPath, {});
      }
    } catch (cause) {
      const error = describeImapError(cause);
      for (const group of target.folders)
        await fail(target.accountId, group, error);
      return;
    }

    const destinationState = destination
      ? accountStates.find((state) => state.role === destination)
      : undefined;
    let moved = false;
    for (const entry of results) {
      if (!entry.ok) {
        await fail(target.accountId, entry.group, entry.error);
        continue;
      }
      const ids = entry.group.rows.map((row) => row.id);
      if (action === "deleteForever") await deleteMessages(ids);
      if (destination) {
        // A newly discovered Trash has no known UIDVALIDITY to check against.
        const knownUidValidity =
          destination === "trash" && trashChanged
            ? null
            : (destinationState?.uidValidity ?? null);
        await relocateMessages(
          target.accountId,
          destination,
          planMovedRows(entry.group.rows, entry.moved, knownUidValidity),
        );
        moved = true;
      }
      result.outcomes.push(outcome(target.accountId, entry.group, null));
    }
    if (moved && destination) requestFolderSync(target.accountId, destination);
  });

  return result;
}
