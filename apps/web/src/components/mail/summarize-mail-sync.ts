import type { MailAccount } from "@/types/mail";

export type MailSyncSummary = {
  /** Most recent sync of any account, null when none has synced yet. */
  lastSyncAt: string | null;
  hasErrors: boolean;
  syncing: boolean;
};

export function summarizeMailSync(
  accounts: readonly MailAccount[],
): MailSyncSummary {
  let lastSyncAt: string | null = null;
  for (const account of accounts) {
    if (
      account.lastSyncAt &&
      (!lastSyncAt || Date.parse(account.lastSyncAt) > Date.parse(lastSyncAt))
    ) {
      lastSyncAt = account.lastSyncAt;
    }
  }

  return {
    lastSyncAt,
    hasErrors: accounts.some(
      (account) => account.enabled && account.lastSyncStatus === "error",
    ),
    syncing: accounts.some((account) => account.syncing),
  };
}
