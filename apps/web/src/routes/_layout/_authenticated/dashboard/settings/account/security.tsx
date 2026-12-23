import { createFileRoute } from "@tanstack/react-router";
import { ChangePasswordSettings } from "@/components/account/change-password/change-password-settings";
import { LocalBackupSettings } from "@/components/account/local-backup/local-backup-settings";
import PageTitle from "@/components/page-title";
import { SettingsPage } from "@/components/settings/settings-page";

export const Route = createFileRoute(
  "/_layout/_authenticated/dashboard/settings/account/security",
)({
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <>
      <PageTitle title="密码与备份" />
      <SettingsPage
        title="密码与备份"
        description="修改本机解锁密码，或一键备份项目数据与本地附件。"
      >
        <ChangePasswordSettings />
        <LocalBackupSettings />
      </SettingsPage>
    </>
  );
}
