import type { MailFolderRole } from "../folders";
import type { FolderOperation } from "../imap/run-folder-operation";

export const MAIL_MESSAGE_ACTIONS = [
  "markRead",
  "markUnread",
  "star",
  "unstar",
  "delete",
  "restore",
  "deleteForever",
] as const;

export type MailMessageAction = (typeof MAIL_MESSAGE_ACTIONS)[number];

export type LocalFlagPatch = { isRead?: boolean; isFlagged?: boolean };

/** Delete only moves INBOX mail; restore and delete forever act on trash. */
export function actionAppliesTo(
  action: MailMessageAction,
  folder: MailFolderRole,
): boolean {
  if (action === "delete") return folder === "inbox";
  if (action === "restore" || action === "deleteForever") {
    return folder === "trash";
  }
  return true;
}

/** The change shown locally before the server confirms it, if any. */
export function localFlagPatch(
  action: MailMessageAction,
): LocalFlagPatch | null {
  switch (action) {
    case "markRead":
      return { isRead: true };
    case "markUnread":
      return { isRead: false };
    case "star":
      return { isFlagged: true };
    case "unstar":
      return { isFlagged: false };
    default:
      return null;
  }
}

/** Where a move sends mail; null for actions that do not move it. */
export function moveDestination(
  action: MailMessageAction,
): MailFolderRole | null {
  if (action === "delete") return "trash";
  if (action === "restore") return "inbox";
  return null;
}

export function folderOperationFor(
  action: MailMessageAction,
  destinationPath: string | null,
): FolderOperation {
  switch (action) {
    case "markRead":
    case "markUnread":
      return { kind: "flag", flag: "\\Seen", add: action === "markRead" };
    case "star":
    case "unstar":
      return { kind: "flag", flag: "\\Flagged", add: action === "star" };
    case "deleteForever":
      return { kind: "expunge" };
    case "delete":
    case "restore":
      if (!destinationPath) throw new Error("A move needs a destination");
      return { kind: "move", destination: destinationPath };
  }
}
