import { Link } from "@tanstack/react-router";
import { NavCountBadge } from "@/components/nav-count-badge";
import {
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar";
import type { MailAccount } from "@/types/mail";

type NavMailAccountItemProps = {
  workspaceId: string;
  account: MailAccount;
  isActive: boolean;
};

/** One mailbox under "Mail", with its own unread INBOX count. */
export function NavMailAccountItem({
  workspaceId,
  account,
  isActive,
}: NavMailAccountItemProps) {
  return (
    <SidebarMenuSubItem>
      <SidebarMenuSubButton
        isActive={isActive}
        aria-current={isActive ? "page" : undefined}
        className="h-7 data-[active=true]:font-medium"
        render={
          <Link
            to="/dashboard/workspace/$workspaceId/mail"
            params={{ workspaceId }}
            search={{ account: account.id }}
          />
        }
      >
        <span className="min-w-0 flex-1 truncate" title={account.label}>
          {account.label}
        </span>
        <NavCountBadge count={account.inboxUnread} emphasize />
      </SidebarMenuSubButton>
    </SidebarMenuSubItem>
  );
}
