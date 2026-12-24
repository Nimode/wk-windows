import { PaperclipIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";
import { formatDateTime, formatRelativeTime } from "@/lib/format";
import type { MailMessageSummary } from "@/types/mail";
import { mailSenderLabel } from "./format-mail-address";

type MailListItemProps = {
  message: MailMessageSummary;
  accountLabel?: string;
  isSelected: boolean;
  onSelect: (message: MailMessageSummary) => void;
};

export function MailListItem({
  message,
  accountLabel,
  isSelected,
  onSelect,
}: MailListItemProps) {
  const { t } = useTranslation();
  const sender =
    mailSenderLabel(message.fromName, message.fromAddress) ??
    t("mail:list.unknownSender");

  return (
    <li>
      <button
        type="button"
        aria-current={isSelected ? "true" : undefined}
        onClick={() => onSelect(message)}
        className={cn(
          "flex w-full cursor-pointer flex-col gap-0.5 rounded-lg px-3 py-2.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
          isSelected ? "bg-accent" : "hover:bg-accent/50",
        )}
      >
        <span className="flex items-center gap-2">
          <span
            className={cn(
              "min-w-0 flex-1 truncate text-[13px]",
              message.isRead
                ? "text-foreground/80"
                : "font-semibold text-foreground",
            )}
            title={message.fromAddress ?? undefined}
          >
            {sender}
          </span>
          {message.hasAttachments ? (
            <PaperclipIcon
              className="size-3.5 shrink-0 text-muted-foreground"
              aria-label={t("mail:list.hasAttachments")}
              role="img"
            />
          ) : null}
          <time
            dateTime={message.sentAt}
            title={formatDateTime(message.sentAt)}
            className="shrink-0 text-muted-foreground text-xs"
          >
            {formatRelativeTime(message.sentAt)}
          </time>
          {/* Always takes its slot so times line up across rows. */}
          <span
            className={cn(
              "size-1.5 shrink-0 rounded-full",
              !message.isRead && "bg-info",
            )}
          >
            {!message.isRead ? (
              <span className="sr-only">{t("mail:list.unread")}</span>
            ) : null}
          </span>
        </span>
        <span
          className={cn(
            "truncate text-[13px]",
            message.isRead ? "text-foreground/70" : "text-foreground",
          )}
        >
          {message.subject || t("mail:list.noSubject")}
        </span>
        {message.snippet || accountLabel ? (
          <span className="truncate text-muted-foreground text-xs">
            {accountLabel ? (
              <span className="text-muted-foreground/80">
                {accountLabel}
                {message.snippet ? " · " : ""}
              </span>
            ) : null}
            {message.snippet}
          </span>
        ) : null}
      </button>
    </li>
  );
}
