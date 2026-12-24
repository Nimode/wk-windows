import type { StatusTone } from "@/components/settings/status-badge";
import type { MailAccount } from "@/types/mail";

export type MailAccountStatus = { tone: StatusTone; labelKey: string };

type StatusInput = Pick<
  MailAccount,
  "enabled" | "syncing" | "lastSyncAt" | "lastSyncStatus"
>;

export function getMailAccountStatus(account: StatusInput): MailAccountStatus {
  if (account.syncing) {
    return { tone: "neutral", labelKey: "mail:accounts.statusSyncing" };
  }
  if (account.lastSyncStatus === "error") {
    return { tone: "destructive", labelKey: "mail:accounts.statusError" };
  }
  if (!account.enabled) {
    return { tone: "warning", labelKey: "mail:accounts.statusPaused" };
  }
  if (!account.lastSyncAt) {
    return { tone: "neutral", labelKey: "mail:accounts.statusPending" };
  }
  return { tone: "success", labelKey: "mail:accounts.statusOk" };
}
