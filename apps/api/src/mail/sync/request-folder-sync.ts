import type { MailFolderRole } from "../folders";
import { syncMailAccount } from "./sync-account";

/** Starts a background sync of one mailbox, e.g. where mail just moved to. */
export function requestFolderSync(accountId: string, role: MailFolderRole) {
  void syncMailAccount(accountId, { roles: [role] }).catch((error: unknown) => {
    console.error(`mail: follow-up sync of account ${accountId} failed`, error);
  });
}
