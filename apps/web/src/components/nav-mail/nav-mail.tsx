import { useLocation, useNavigate } from "@tanstack/react-router";
import { ChevronRight, Mail } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { readLastMailAccount } from "@/components/mail/last-mail-account";
import { resolveMailAccountId } from "@/components/mail/resolve-mail-account";
import { NavCountBadge } from "@/components/nav-count-badge";
import useAuth from "@/components/providers/auth-provider/hooks/use-auth";
import { Collapsible, CollapsiblePanel } from "@/components/ui/collapsible";
import {
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  useSidebar,
} from "@/components/ui/sidebar";
import useMailAccounts from "@/hooks/queries/mail/use-mail-accounts";
import { cn } from "@/lib/cn";
import { NavMailAccountItem } from "./nav-mail-account-item";

type NavMailProps = {
  workspaceId: string;
  /** Current path without a trailing slash. */
  pathname: string;
};

/**
 * "Mail" with one sub-item per mailbox in the user's order. Expanded, each
 * mailbox shows its unread INBOX count; collapsed (or as an icon), "Mail"
 * shows the total.
 */
export function NavMail({ workspaceId, pathname }: NavMailProps) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { state, isMobile } = useSidebar();
  const { data: accounts = [] } = useMailAccounts({ poll: true });
  const [open, setOpen] = useState(true);
  const panelId = useId();
  const onMail = pathname === `/dashboard/workspace/${workspaceId}/mail`;
  const viewedAccountId = useLocation({
    select: (location) => {
      const account = (location.search as { account?: unknown }).account;
      return typeof account === "string" ? account : undefined;
    },
  });

  const iconOnly = state === "collapsed" && !isMobile;
  const listed = open && accounts.length > 0 && !iconOnly;
  const total = accounts.reduce((sum, account) => sum + account.inboxUnread, 0);
  const title = t("navigation:sidebar.mail");

  const openLastViewed = () => {
    const account = resolveMailAccountId(
      accounts,
      undefined,
      readLastMailAccount(user?.id),
    );
    void navigate({
      to: "/dashboard/workspace/$workspaceId/mail",
      params: { workspaceId },
      search: account ? { account } : {},
    });
  };

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        tooltip={title}
        isActive={onMail && !listed}
        size="default"
        className="h-8 text-sm"
        onClick={openLastViewed}
      >
        <Mail aria-hidden />
        <span>{title}</span>
        {listed ? null : <NavCountBadge count={total} emphasize />}
      </SidebarMenuButton>
      {accounts.length > 0 ? (
        <>
          <SidebarMenuAction
            aria-expanded={listed}
            aria-controls={panelId}
            aria-label={
              open
                ? t("navigation:sidebar.mailCollapse")
                : t("navigation:sidebar.mailExpand")
            }
            className="text-sidebar-foreground/60"
            onClick={() => setOpen((current) => !current)}
          >
            <ChevronRight
              aria-hidden="true"
              className={cn(
                "size-3.5! transition-transform duration-150 ease-out motion-reduce:transition-none",
                open && "rotate-90",
              )}
            />
          </SidebarMenuAction>
          <Collapsible open={listed}>
            <CollapsiblePanel id={panelId}>
              <SidebarMenuSub
                aria-label={title}
                className="mx-4 my-0.5 gap-0.5 px-2"
              >
                {accounts.map((account) => (
                  <NavMailAccountItem
                    key={account.id}
                    workspaceId={workspaceId}
                    account={account}
                    isActive={onMail && viewedAccountId === account.id}
                  />
                ))}
              </SidebarMenuSub>
            </CollapsiblePanel>
          </Collapsible>
        </>
      ) : null}
    </SidebarMenuItem>
  );
}
