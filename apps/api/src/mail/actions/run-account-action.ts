import { INBOX_PATH } from "../folders";
import {
  describeImapError,
  type MailErrorDescription,
} from "../imap/describe-imap-error";
import type { MailImapClient } from "../imap/mail-imap-client";
import { MailOperationError } from "../imap/mail-operation-error";
import { resolveTrashPath } from "../imap/resolve-trash-folder";
import {
  type MoveResult,
  runFolderOperation,
} from "../imap/run-folder-operation";
import type { FolderGroup } from "./group-targets";
import {
  folderOperationFor,
  type MailMessageAction,
  moveDestination,
} from "./message-action";

export type GroupResult =
  | { group: FolderGroup; ok: true; moved: MoveResult | null }
  | { group: FolderGroup; ok: false; error: MailErrorDescription };

export type AccountActionResult = {
  results: GroupResult[];
  /** The Trash path in use after the run; differs when it was re-resolved. */
  trashPath: string | null;
};

function noTrash(): MailOperationError {
  return new MailOperationError(
    "trash_unavailable",
    "The account has no Trash folder",
  );
}

function isCommandFailure(error: unknown): boolean {
  return (
    error instanceof MailOperationError && error.mailCode === "command_failed"
  );
}

/**
 * Applies one action to every folder group of one account over a single
 * connection. Each group succeeds or fails on its own. A move to Trash that
 * the server rejects re-discovers the Trash folder once and retries there,
 * in case the cached one was renamed.
 */
export async function runAccountAction(
  client: MailImapClient,
  action: MailMessageAction,
  cachedTrashPath: string | null,
  groups: readonly FolderGroup[],
): Promise<AccountActionResult> {
  let trashPath = cachedTrashPath;
  let trashResolved = false;
  const resolveTrash = async () => {
    trashPath = await resolveTrashPath(client);
    trashResolved = true;
    return trashPath;
  };
  const results: GroupResult[] = [];

  for (const group of groups) {
    try {
      const sourcePath = group.folder === "inbox" ? INBOX_PATH : trashPath;
      if (!sourcePath) throw noTrash();

      const destination = moveDestination(action);
      let destinationPath =
        destination === "inbox"
          ? INBOX_PATH
          : destination === "trash"
            ? (trashPath ?? (await resolveTrash()))
            : null;
      if (destination && !destinationPath) throw noTrash();

      const target = {
        path: sourcePath,
        uidValidity: group.uidValidity,
        uids: group.rows.map((row) => row.uid),
      };
      let outcome;
      try {
        outcome = await runFolderOperation(
          client,
          target,
          folderOperationFor(action, destinationPath),
        );
      } catch (error) {
        if (
          destination !== "trash" ||
          trashResolved ||
          !isCommandFailure(error)
        ) {
          throw error;
        }
        const previous = destinationPath;
        destinationPath = await resolveTrash();
        if (!destinationPath) throw noTrash();
        if (destinationPath === previous) throw error;
        outcome = await runFolderOperation(
          client,
          target,
          folderOperationFor(action, destinationPath),
        );
      }
      results.push({ group, ok: true, moved: outcome.moved });
    } catch (error) {
      results.push({ group, ok: false, error: describeImapError(error) });
    }
  }

  return { results, trashPath };
}
