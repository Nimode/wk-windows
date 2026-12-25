import { Link } from "@tanstack/react-router";
import { CheckCheck, Inbox } from "lucide-react";
import { useTranslation } from "react-i18next";
import { InboxListItem } from "@/components/inbox/inbox-list-item";
import { Button } from "@/components/ui/button";
import useMarkAllNotificationsAsRead from "@/hooks/mutations/notification/use-mark-all-notifications-as-read";
import type { Notification } from "@/types/notification";

/** How many of the newest notifications the bell lists. */
export const BELL_NOTIFICATION_LIMIT = 8;

type NotificationBellPanelProps = {
  workspaceId: string;
  /** Newest first, as the notifications query returns them. */
  notifications: Notification[];
  unreadCount: number;
  onOpenNotification: (notification: Notification) => void;
  onViewAll: () => void;
};

export function NotificationBellPanel({
  workspaceId,
  notifications,
  unreadCount,
  onOpenNotification,
  onViewAll,
}: NotificationBellPanelProps) {
  const { t } = useTranslation();
  const { mutate: markAllAsRead } = useMarkAllNotificationsAsRead(workspaceId);
  const recent = notifications.slice(0, BELL_NOTIFICATION_LIMIT);

  return (
    <div className="flex max-h-[min(32rem,70vh)] flex-col">
      <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-border/60 border-b px-3">
        <h2 className="font-medium text-sm">{t("notifications:bell.title")}</h2>
        <Button
          variant="ghost"
          size="xs"
          disabled={unreadCount === 0}
          className="text-muted-foreground"
          onClick={() => markAllAsRead()}
        >
          <CheckCheck aria-hidden="true" />
          {t("common:actions.markAllRead")}
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto py-1">
        {recent.length === 0 ? (
          <div className="flex flex-col items-center gap-1 px-6 py-10 text-center">
            <Inbox
              aria-hidden="true"
              className="mb-1 size-5 text-muted-foreground/50"
            />
            <p className="text-muted-foreground text-sm">
              {t("notifications:emptyTitle")}
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-0.5 px-1">
            {recent.map((notification) => (
              <InboxListItem
                key={notification.id}
                notification={notification}
                isSelected={false}
                onSelect={onOpenNotification}
              />
            ))}
          </ul>
        )}
      </div>
      <div className="shrink-0 border-border/60 border-t p-1">
        <Link
          to="/dashboard/workspace/$workspaceId/inbox"
          params={{ workspaceId }}
          onClick={onViewAll}
          className="flex h-8 items-center justify-center rounded-md text-muted-foreground text-sm hover:bg-accent/50 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {t("notifications:bell.viewAll")}
        </Link>
      </div>
    </div>
  );
}
