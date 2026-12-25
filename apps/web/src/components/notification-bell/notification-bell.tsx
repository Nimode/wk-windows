import { useNavigate } from "@tanstack/react-router";
import { Bell } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Popover, PopoverPopup, PopoverTrigger } from "@/components/ui/popover";
import useMarkNotificationAsRead from "@/hooks/mutations/notification/use-mark-notification-as-read";
import useGetNotifications from "@/hooks/queries/notification/use-get-notifications";
import useActiveWorkspace from "@/hooks/queries/workspace/use-active-workspace";
import type { Notification } from "@/types/notification";
import { NotificationBellPanel } from "./notification-bell-panel";

/**
 * The sidebar header's bell: unread count, recent notifications, and the way
 * to the full notifications page. Uses the same query as that page, so live
 * updates reach both.
 */
export function NotificationBell() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const { data: workspace } = useActiveWorkspace();
  const { data: notifications = [] } = useGetNotifications(workspace?.id);
  const { mutate: markAsRead } = useMarkNotificationAsRead();

  if (!workspace) return null;

  const unread = notifications.filter((item) => !item.isRead).length;
  const label = unread
    ? t("notifications:bell.labelUnread", { count: unread })
    : t("notifications:bell.label");

  const openNotification = (notification: Notification) => {
    if (!notification.isRead) markAsRead(notification.id);
    setOpen(false);
    void navigate({
      to: "/dashboard/workspace/$workspaceId/inbox",
      params: { workspaceId: workspace.id },
      search: { notification: notification.id },
    });
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label={label}
            title={label}
            className="relative size-8 shrink-0 text-muted-foreground hover:bg-sidebar-accent/70"
          />
        }
      >
        <Bell aria-hidden="true" className="size-4" />
        {unread ? (
          <span
            aria-hidden="true"
            data-testid="notification-bell-badge"
            className="absolute top-0.5 right-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-foreground px-0.5 font-semibold text-[9px] text-background tabular-nums"
          >
            {unread > 99 ? "99+" : unread}
          </span>
        ) : null}
      </PopoverTrigger>
      <PopoverPopup align="end" className="w-80 p-0">
        <NotificationBellPanel
          workspaceId={workspace.id}
          notifications={notifications}
          unreadCount={unread}
          onOpenNotification={openNotification}
          onViewAll={() => setOpen(false)}
        />
      </PopoverPopup>
    </Popover>
  );
}
