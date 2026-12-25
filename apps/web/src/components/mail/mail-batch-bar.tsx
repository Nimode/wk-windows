import {
  ArchiveRestoreIcon,
  MailIcon,
  MailOpenIcon,
  StarIcon,
  StarOffIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";
import type { ComponentType } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import type { MailMessageAction, MailView } from "@/types/mail";

type MailBatchBarProps = {
  view: MailView;
  count: number;
  pending: boolean;
  onAction: (action: MailMessageAction) => void;
  onClear: () => void;
};

type BatchAction = {
  action: MailMessageAction;
  labelKey: string;
  icon: ComponentType<{ "aria-hidden"?: boolean }>;
  destructive?: boolean;
};

const INBOX_ACTIONS: BatchAction[] = [
  { action: "markRead", labelKey: "mail:actions.markRead", icon: MailOpenIcon },
  { action: "markUnread", labelKey: "mail:actions.markUnread", icon: MailIcon },
  { action: "star", labelKey: "mail:actions.star", icon: StarIcon },
  { action: "unstar", labelKey: "mail:actions.unstar", icon: StarOffIcon },
  {
    action: "delete",
    labelKey: "mail:actions.delete",
    icon: Trash2Icon,
    destructive: true,
  },
];

const TRASH_ACTIONS: BatchAction[] = [
  {
    action: "restore",
    labelKey: "mail:actions.restore",
    icon: ArchiveRestoreIcon,
  },
  {
    action: "deleteForever",
    labelKey: "mail:actions.deleteForever",
    icon: Trash2Icon,
    destructive: true,
  },
];

/** Replaces the toolbar while messages are selected. */
export function MailBatchBar({
  view,
  count,
  pending,
  onAction,
  onClear,
}: MailBatchBarProps) {
  const { t } = useTranslation();
  const actions = view === "trash" ? TRASH_ACTIONS : INBOX_ACTIONS;

  return (
    <div
      role="toolbar"
      aria-label={t("mail:batch.label")}
      aria-busy={pending}
      className="flex flex-wrap items-center gap-1 border-border/60 border-b p-3"
    >
      <span role="status" className="me-auto font-medium text-xs">
        {t("mail:batch.selected", { count })}
      </span>
      {actions.map(({ action, labelKey, icon: Icon, destructive }) => (
        <Button
          key={action}
          type="button"
          variant="ghost"
          size="xs"
          disabled={pending}
          className={destructive ? "text-destructive-foreground" : undefined}
          onClick={() => onAction(action)}
        >
          <Icon aria-hidden />
          {t(labelKey)}
        </Button>
      ))}
      <Button
        type="button"
        variant="ghost"
        size="xs"
        disabled={pending}
        onClick={onClear}
      >
        <XIcon aria-hidden="true" />
        {t("mail:batch.clear")}
      </Button>
    </div>
  );
}
