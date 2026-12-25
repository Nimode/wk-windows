import { CircleAlertIcon, RefreshCwIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import useSyncMail from "@/hooks/mutations/mail/use-sync-mail";
import { cn } from "@/lib/cn";
import { formatDateTime, formatRelativeTime } from "@/lib/format";
import type { MailAccount } from "@/types/mail";
import { mailErrorKey } from "./mail-copy-keys";

type MailSyncButtonProps = { account: MailAccount };

/** Syncs the mailbox on screen and shows how its last sync went. */
export function MailSyncButton({ account }: MailSyncButtonProps) {
  const { t } = useTranslation();
  const { mutate: sync, isPending } = useSyncMail();
  const syncing = isPending || account.syncing;
  const failed = account.lastSyncStatus === "error";
  // The reasons run long, so they sit in the tooltip, not the header.
  const failureDetail = failed
    ? [
        t(mailErrorKey(account.lastSyncErrorCode)),
        account.lastSyncError
          ? t("mail:accounts.serverReply", { message: account.lastSyncError })
          : null,
      ]
        .filter(Boolean)
        .join(" ")
    : undefined;

  return (
    <div className="flex items-center gap-2">
      <span
        className="hidden items-center gap-1 text-muted-foreground text-xs sm:flex"
        role="status"
      >
        {failed ? (
          <span className="flex items-center gap-1" title={failureDetail}>
            <CircleAlertIcon
              aria-hidden="true"
              className="size-3.5 text-destructive-foreground"
            />
            {t("mail:page.syncFailed")}
            <span className="sr-only">{failureDetail}</span>
          </span>
        ) : account.lastSyncAt ? (
          <span title={formatDateTime(account.lastSyncAt)}>
            {t("mail:page.lastSynced", {
              time: formatRelativeTime(account.lastSyncAt),
            })}
          </span>
        ) : (
          t("mail:page.neverSynced")
        )}
      </span>
      <Button
        type="button"
        variant="outline"
        size="xs"
        disabled={syncing}
        onClick={() => sync(account.id)}
      >
        <RefreshCwIcon
          aria-hidden="true"
          className={cn(syncing && "motion-safe:animate-spin")}
        />
        {syncing ? t("mail:page.syncing") : t("mail:page.syncNow")}
      </Button>
    </div>
  );
}
