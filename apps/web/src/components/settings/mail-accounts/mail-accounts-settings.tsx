import { MailIcon, MailXIcon, PlusIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsEmpty } from "@/components/settings/settings-empty";
import { SettingsRowsSkeleton } from "@/components/settings/settings-rows-skeleton";
import { SettingsSection } from "@/components/settings/settings-section";
import { Button } from "@/components/ui/button";
import useMailAccounts from "@/hooks/queries/mail/use-mail-accounts";
import type { MailAccount } from "@/types/mail";
import { MailAccountDialog } from "./mail-account-dialog";
import { MailAccountRow } from "./mail-account-row";

export function MailAccountsSettings() {
  const { t } = useTranslation();
  const {
    data: accounts,
    isPending,
    isError,
  } = useMailAccounts({
    poll: true,
  });
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<MailAccount>();

  const openDialog = (account?: MailAccount) => {
    setEditing(account);
    setDialogOpen(true);
  };

  const addButton = (
    <Button type="button" size="sm" onClick={() => openDialog()}>
      <PlusIcon aria-hidden="true" />
      {t("mail:accounts.add")}
    </Button>
  );

  return (
    <SettingsSection title={t("mail:accounts.title")} action={addButton}>
      <SettingsCard>
        {isPending ? (
          <SettingsRowsSkeleton />
        ) : isError ? (
          <SettingsEmpty
            icon={<MailXIcon />}
            title={t("mail:accounts.loadFailed")}
          />
        ) : accounts.length === 0 ? (
          <SettingsEmpty
            icon={<MailIcon />}
            title={t("mail:accounts.empty")}
            description={t("mail:accounts.emptyDescription")}
          />
        ) : (
          accounts.map((account) => (
            <MailAccountRow
              key={account.id}
              account={account}
              onEdit={openDialog}
            />
          ))
        )}
      </SettingsCard>
      <MailAccountDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        account={editing}
      />
    </SettingsSection>
  );
}
