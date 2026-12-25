import type { ListResponse } from "imapflow";
import type { MailImapClient } from "./mail-imap-client";

export type ListedFolder = Pick<
  ListResponse,
  "path" | "flags" | "specialUse" | "specialUseSource"
>;

// Names providers use when the server does not announce SPECIAL-USE, in
// order of preference: QQ and iCloud, 163, Gmail, then generic servers.
const TRASH_NAMES = [
  "Deleted Messages",
  "已删除",
  "[Gmail]/Trash",
  "[Google Mail]/Trash",
  "Trash",
  "Deleted",
  "Deleted Items",
  "INBOX.Trash",
  "INBOX/Trash",
].map((name) => name.toLowerCase());

const TRASH_FLAG = "\\trash";

function selectable(folder: ListedFolder): boolean {
  for (const flag of folder.flags ?? []) {
    const lower = flag.toLowerCase();
    if (lower === "\\noselect" || lower === "\\nonexistent") return false;
  }
  return true;
}

function hasTrashFlag(folder: ListedFolder): boolean {
  for (const flag of folder.flags ?? []) {
    if (flag.toLowerCase() === TRASH_FLAG) return true;
  }
  return false;
}

/**
 * Picks the Trash folder: the one the server marks `\Trash` (SPECIAL-USE),
 * then a well-known provider name, then imapflow's own name guess. Null
 * when the account has none; deleting must then fail instead of expunging.
 */
export function pickTrashFolder(
  folders: readonly ListedFolder[],
): string | null {
  const candidates = folders.filter(selectable);

  const declared = candidates.find(
    (folder) =>
      hasTrashFlag(folder) ||
      (folder.specialUse?.toLowerCase() === TRASH_FLAG &&
        folder.specialUseSource !== "name"),
  );
  if (declared) return declared.path;

  for (const name of TRASH_NAMES) {
    const named = candidates.find(
      (folder) => folder.path.toLowerCase() === name,
    );
    if (named) return named.path;
  }

  const guessed = candidates.find(
    (folder) => folder.specialUse?.toLowerCase() === TRASH_FLAG,
  );
  return guessed?.path ?? null;
}

export async function resolveTrashPath(
  client: Pick<MailImapClient, "list">,
): Promise<string | null> {
  return pickTrashFolder(await client.list());
}
