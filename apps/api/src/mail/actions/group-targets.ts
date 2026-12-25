import type { MailFolderRole } from "../folders";

export type ActionRow = {
  id: string;
  accountId: string;
  folder: MailFolderRole;
  uid: number;
  uidValidity: number;
  isRead: boolean;
  isFlagged: boolean;
};

export type FolderGroup = {
  folder: MailFolderRole;
  uidValidity: number;
  rows: ActionRow[];
};

export type AccountGroup = { accountId: string; folders: FolderGroup[] };

/**
 * One group per account, and inside it one per mailbox and UIDVALIDITY, so
 * each account needs one connection and each mailbox one command. Rows
 * stored under an older UIDVALIDITY get their own group, which then fails
 * on its own instead of touching whatever those UIDs mean now.
 */
export function groupActionTargets(rows: readonly ActionRow[]): AccountGroup[] {
  const accounts = new Map<string, Map<string, FolderGroup>>();

  for (const row of rows) {
    let folders = accounts.get(row.accountId);
    if (!folders) {
      folders = new Map();
      accounts.set(row.accountId, folders);
    }
    const key = `${row.folder}:${row.uidValidity}`;
    let group = folders.get(key);
    if (!group) {
      group = { folder: row.folder, uidValidity: row.uidValidity, rows: [] };
      folders.set(key, group);
    }
    group.rows.push(row);
  }

  return [...accounts].map(([accountId, folders]) => ({
    accountId,
    folders: [...folders.values()],
  }));
}
