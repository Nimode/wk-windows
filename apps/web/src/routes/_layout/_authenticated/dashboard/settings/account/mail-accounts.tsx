import { createFileRoute } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import PageTitle from "@/components/page-title";
import { MailAccountsSettings } from "@/components/settings/mail-accounts/mail-accounts-settings";
import { MailPreferencesSettings } from "@/components/settings/mail-accounts/mail-preferences-settings";
import { SettingsPage } from "@/components/settings/settings-page";

export const Route = createFileRoute(
  "/_layout/_authenticated/dashboard/settings/account/mail-accounts",
)({
  component: RouteComponent,
});

function RouteComponent() {
  const { t } = useTranslation();

  return (
    <>
      <PageTitle title={t("mail:accounts.pageTitle")} />
      <SettingsPage
        title={t("mail:accounts.title")}
        description={t("mail:accounts.subtitle")}
      >
        <MailAccountsSettings />
        <MailPreferencesSettings />
      </SettingsPage>
    </>
  );
}
