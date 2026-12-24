import { CircleAlertIcon, RefreshCwIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import useSyncMail from "@/hooks/mutations/mail/use-sync-mail";
import { cn } from "@/lib/cn";
import { formatDateTime, formatRelativeTime } from "@/lib/format";
import type { MailAccount } from "@/types/mail";
import { summarizeMailSync } from "./summarize-mail-sync";

type MailSyncButtonProps = { accounts: MailAccount[] };

export function MailSyncButton({ accounts }: MailSyncButtonProps) {
  const { t } = useTranslation();
  const { mutate: sync, isPending } = useSyncMail();
  const summary = summarizeMailSync(accounts);
  const syncing = isPending || summary.syncing;

  return (
    <div className="flex items-center gap-2">
      <span
        className="hidden items-center gap-1 text-muted-foreground text-xs sm:flex"
        role="status"
      >
        {summary.hasErrors ? (
          <>
            <CircleAlertIcon
              aria-hidden="true"
              className="size-3.5 text-destructive-foreground"
            />
            {t("mail:page.syncProblem")}
          </>
        ) : summary.lastSyncAt ? (
          <span title={formatDateTime(summary.lastSyncAt)}>
            {t("mail:page.lastSynced", {
              time: formatRelativeTime(summary.lastSyncAt),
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
        onClick={() => sync(undefined)}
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
