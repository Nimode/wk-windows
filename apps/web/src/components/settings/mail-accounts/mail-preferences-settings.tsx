import { useTranslation } from "react-i18next";
import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsRowsSkeleton } from "@/components/settings/settings-rows-skeleton";
import { SettingsSection } from "@/components/settings/settings-section";
import useUpdateMailSettings from "@/hooks/mutations/mail/use-update-mail-settings";
import useMailSettings from "@/hooks/queries/mail/use-mail-settings";
import { MailPreferenceSwitch } from "./mail-preference-switch";
import { MailTrustedSendersList } from "./mail-trusted-senders-list";

export function MailPreferencesSettings() {
  const { t } = useTranslation();
  const { data: settings, isPending, isError } = useMailSettings();
  const { mutate: update } = useUpdateMailSettings();

  return (
    <SettingsSection
      title={t("mail:preferences.title")}
      description={t("mail:preferences.description")}
    >
      <SettingsCard>
        {isPending ? (
          <SettingsRowsSkeleton />
        ) : isError ? (
          <p role="alert" className="px-4 py-3.5 text-muted-foreground text-sm">
            {t("mail:preferences.loadFailed")}
          </p>
        ) : (
          <>
            <MailPreferenceSwitch
              title={t("mail:preferences.syncReadOnOpen")}
              description={t("mail:preferences.syncReadOnOpenDescription")}
              checked={settings.syncReadOnOpen}
              onCheckedChange={(syncReadOnOpen) => update({ syncReadOnOpen })}
            />
            <MailPreferenceSwitch
              title={t("mail:preferences.autoLoadRemoteImages")}
              description={t(
                "mail:preferences.autoLoadRemoteImagesDescription",
              )}
              checked={settings.autoLoadRemoteImages}
              onCheckedChange={(autoLoadRemoteImages) =>
                update({ autoLoadRemoteImages })
              }
            />
          </>
        )}
      </SettingsCard>
      <MailTrustedSendersList />
    </SettingsSection>
  );
}
