import type { MailImapClient } from "./mail-imap-client";
import { MailOperationError } from "./mail-operation-error";
import { toUidSet } from "./uid-set";

export type FolderOperation =
  | { kind: "flag"; flag: "\\Seen" | "\\Flagged"; add: boolean }
  | { kind: "move"; destination: string }
  | { kind: "expunge" };

export type FolderTarget = {
  path: string;
  /** The UIDVALIDITY the UIDs were stored under. */
  uidValidity: number;
  uids: readonly number[];
};

export type MoveResult = {
  /** UIDVALIDITY of the destination, when the server reported COPYUID. */
  uidValidity: number | null;
  uidMap: ReadonlyMap<number, number> | null;
};

export type FolderOperationResult = { moved: MoveResult | null };

function commandFailed(): MailOperationError {
  return new MailOperationError(
    "command_failed",
    "The mail server rejected the command",
  );
}

/**
 * Runs one operation on a set of UIDs of one mailbox, in one command. The
 * mailbox is opened read-write; when its UIDVALIDITY no longer matches, the
 * UIDs could name other messages, so nothing is touched.
 */
export async function runFolderOperation(
  client: MailImapClient,
  target: FolderTarget,
  operation: FolderOperation,
): Promise<FolderOperationResult> {
  const range = toUidSet(target.uids);
  if (!range) return { moved: null };

  const lock = await client.getMailboxLock(target.path);
  try {
    const mailbox = client.mailbox;
    if (!mailbox) {
      throw new MailOperationError(
        "mailbox_unavailable",
        `${target.path} is not available`,
      );
    }
    if (Number(mailbox.uidValidity) !== target.uidValidity) {
      throw new MailOperationError(
        "mailbox_changed",
        `${target.path} changed on the server`,
      );
    }

    if (operation.kind === "flag") {
      const done = operation.add
        ? await client.messageFlagsAdd(range, [operation.flag], { uid: true })
        : await client.messageFlagsRemove(range, [operation.flag], {
            uid: true,
          });
      if (!done) throw commandFailed();
      return { moved: null };
    }

    if (operation.kind === "expunge") {
      // Without UIDPLUS imapflow falls back to a plain EXPUNGE, which would
      // also erase every other \Deleted message in the folder. Refuse.
      if (!client.capabilities?.has("UIDPLUS")) {
        throw new MailOperationError(
          "command_failed",
          "The mail server cannot permanently delete single messages (no UIDPLUS)",
        );
      }
      // \Deleted, then UID EXPUNGE of exactly these UIDs.
      if (!(await client.messageDelete(range, { uid: true }))) {
        throw commandFailed();
      }
      return { moved: null };
    }

    // imapflow sends UID MOVE, or COPY + \Deleted + EXPUNGE without MOVE.
    const result = await client.messageMove(range, operation.destination, {
      uid: true,
    });
    if (!result) throw commandFailed();
    return {
      moved: {
        uidValidity:
          result.uidValidity === undefined ? null : Number(result.uidValidity),
        uidMap: result.uidMap ?? null,
      },
    };
  } finally {
    lock.release();
  }
}
