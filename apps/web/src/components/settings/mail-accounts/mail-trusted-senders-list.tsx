import { ShieldCheckIcon, XIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsEmpty } from "@/components/settings/settings-empty";
import { SettingsRow } from "@/components/settings/settings-row";
import { SettingsRowsSkeleton } from "@/components/settings/settings-rows-skeleton";
import { Button } from "@/components/ui/button";
import useRemoveMailTrustedSender from "@/hooks/mutations/mail/use-remove-mail-trusted-sender";
import useMailTrustedSenders from "@/hooks/queries/mail/use-mail-trusted-senders";

export function MailTrustedSendersList() {
  const { t } = useTranslation();
  const { data: senders, isPending, isError } = useMailTrustedSenders();
  const {
    mutate: remove,
    isPending: removing,
    variables,
  } = useRemoveMailTrustedSender();

  return (
    <div className="space-y-2">
      <h3 className="font-medium text-sm">
        {t("mail:preferences.trustedSenders")}
      </h3>
      <SettingsCard>
        {isPending ? (
          <SettingsRowsSkeleton />
        ) : isError ? (
          <p role="alert" className="px-4 py-3.5 text-muted-foreground text-sm">
            {t("mail:preferences.loadFailed")}
          </p>
        ) : senders.length === 0 ? (
          <SettingsEmpty
            icon={<ShieldCheckIcon />}
            title={t("mail:preferences.noTrustedSenders")}
            description={t("mail:preferences.noTrustedSendersDescription")}
          />
        ) : (
          senders.map((sender) => (
            <SettingsRow
              key={sender.id}
              icon={<ShieldCheckIcon aria-hidden="true" />}
              title={sender.address}
            >
              <Button
                type="button"
                variant="ghost"
                size="xs"
                disabled={removing && variables === sender.id}
                aria-label={t("mail:preferences.removeTrustedSender", {
                  address: sender.address,
                })}
                onClick={() => remove(sender.id)}
              >
                <XIcon aria-hidden="true" />
                {t("mail:preferences.remove")}
              </Button>
            </SettingsRow>
          ))
        )}
      </SettingsCard>
    </div>
  );
}
