import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Lock, Settings } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { lockVault } from "@/components/vault/session/vault-session";
import { authClient } from "@/lib/auth-client";

export function NavSecondary() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isLocking, setIsLocking] = useState(false);

  const handleLockWorkspace = async () => {
    if (isLocking) return;
    setIsLocking(true);
    // The vault key is dropped before anything else, even if sign-out fails.
    lockVault();
    try {
      await authClient.signOut();
      queryClient.clear();
      await navigate({ to: "/auth/sign-in", replace: true });
    } finally {
      setIsLocking(false);
    }
  };

  return (
    <SidebarMenu className="gap-0.5">
      <SidebarMenuItem>
        <SidebarMenuButton
          size="default"
          className="h-8 text-sm"
          disabled={isLocking}
          onClick={() => void handleLockWorkspace()}
        >
          <Lock aria-hidden="true" />
          <span>锁定屏幕</span>
        </SidebarMenuButton>
      </SidebarMenuItem>
      <SidebarMenuItem>
        <SidebarMenuButton
          size="default"
          className="h-8 text-sm"
          onClick={() =>
            navigate({ to: "/dashboard/settings/account/information" })
          }
        >
          <Settings aria-hidden="true" />
          <span>{t("navigation:userMenu.settings")}</span>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
