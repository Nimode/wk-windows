import { useLocation, useNavigate } from "@tanstack/react-router";
import { CircleCheck, House, KeyRound, NotebookPen } from "lucide-react";
import type { ComponentType } from "react";
import { useTranslation } from "react-i18next";
import { NavCountBadge } from "@/components/nav-count-badge";
import { NavMail } from "@/components/nav-mail/nav-mail";
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import useGetAssignedTasks from "@/hooks/queries/task/use-get-assigned-tasks";
import useActiveWorkspace from "@/hooks/queries/workspace/use-active-workspace";

type NavItem = {
  title: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: true }>;
  url: string;
  count?: number;
  emphasizeCount?: boolean;
};

export function NavMain() {
  const { t } = useTranslation();
  const { data: workspace } = useActiveWorkspace();
  const navigate = useNavigate();
  const pathname = useLocation({
    select: (location) => location.pathname.replace(/\/+$/, ""),
  });
  const { data: assignedTasks } = useGetAssignedTasks(workspace?.id, true);

  if (!workspace) return null;

  const homeUrl = `/dashboard/workspace/${workspace.id}`;

  const itemsBeforeMail: NavItem[] = [
    { title: t("navigation:sidebar.home"), icon: House, url: homeUrl },
    {
      title: t("navigation:sidebar.quickNotes"),
      icon: NotebookPen,
      url: `${homeUrl}/quick-notes`,
    },
    {
      title: t("navigation:sidebar.assets"),
      icon: KeyRound,
      url: `${homeUrl}/assets`,
    },
  ];
  const itemsAfterMail: NavItem[] = [
    {
      title: t("navigation:sidebar.myTasks"),
      icon: CircleCheck,
      url: `${homeUrl}/my-tasks`,
      count: assignedTasks?.total,
    },
  ];

  const renderItem = (item: NavItem) => (
    <SidebarMenuItem key={item.url}>
      <SidebarMenuButton
        tooltip={item.title}
        isActive={pathname === item.url}
        size="default"
        className="h-8 text-sm"
        onClick={() => navigate({ to: item.url })}
      >
        <item.icon aria-hidden />
        <span>{item.title}</span>
        <NavCountBadge count={item.count} emphasize={item.emphasizeCount} />
      </SidebarMenuButton>
    </SidebarMenuItem>
  );

  return (
    <SidebarGroup className="gap-1 p-2">
      <SidebarGroupContent>
        <SidebarMenu className="gap-0.5">
          {itemsBeforeMail.map(renderItem)}
          <NavMail workspaceId={workspace.id} pathname={pathname} />
          {itemsAfterMail.map(renderItem)}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}
