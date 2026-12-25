import { PaperclipIcon, StarIcon } from "lucide-react";
import type { MouseEvent } from "react";
import { useTranslation } from "react-i18next";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/cn";
import { formatDateTime, formatRelativeTime } from "@/lib/format";
import type { MailMessageSummary } from "@/types/mail";
import { mailSenderLabel } from "./format-mail-address";
import type { MailSelectionGesture } from "./use-mail-selection";

type MailListItemProps = {
  message: MailMessageSummary;
  accountLabel?: string;
  isSelected: boolean;
  isChecked: boolean;
  /** Checkboxes stay visible once anything is selected. */
  selectionMode: boolean;
  onSelect: (message: MailMessageSummary) => void;
  onCheck: (id: string, gesture: MailSelectionGesture) => void;
};

function gestureOf(event: Event | undefined): MailSelectionGesture {
  return event && "shiftKey" in event && event.shiftKey ? "range" : "toggle";
}

export function MailListItem({
  message,
  accountLabel,
  isSelected,
  isChecked,
  selectionMode,
  onSelect,
  onCheck,
}: MailListItemProps) {
  const { t } = useTranslation();
  const sender =
    mailSenderLabel(message.fromName, message.fromAddress) ??
    t("mail:list.unknownSender");
  const subject = message.subject || t("mail:list.noSubject");

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (event.shiftKey) {
      event.preventDefault();
      onCheck(message.id, "range");
    } else if (event.ctrlKey || event.metaKey) {
      onCheck(message.id, "toggle");
    } else {
      onSelect(message);
    }
  };

  return (
    <li
      className={cn(
        "group flex items-start rounded-lg transition-colors",
        isSelected
          ? "bg-accent"
          : isChecked
            ? "bg-accent/60"
            : "hover:bg-accent/50",
      )}
    >
      <span
        className={cn(
          "flex shrink-0 py-3 ps-2.5",
          !selectionMode &&
            !isChecked &&
            "opacity-0 focus-within:opacity-100 group-hover:opacity-100",
        )}
      >
        <Checkbox
          checked={isChecked}
          aria-label={t("mail:list.selectMessage", { subject })}
          onCheckedChange={(_checked, details) =>
            onCheck(message.id, gestureOf(details.event))
          }
        />
      </span>
      <button
        type="button"
        aria-current={isSelected ? "true" : undefined}
        onClick={handleClick}
        className="flex min-w-0 flex-1 cursor-pointer select-none flex-col gap-0.5 rounded-lg px-2.5 py-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
          {message.isFlagged ? (
            <StarIcon
              className="size-3.5 shrink-0 fill-warning text-warning"
              aria-label={t("mail:list.starred")}
              role="img"
            />
          ) : null}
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
          {subject}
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
