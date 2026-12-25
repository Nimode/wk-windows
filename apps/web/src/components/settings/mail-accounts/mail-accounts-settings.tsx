import { MailIcon, MailXIcon, PlusIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { moveItem } from "@/components/project/sortable/apply-order";
import { SortableList } from "@/components/project/sortable/sortable-list";
import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsEmpty } from "@/components/settings/settings-empty";
import { SettingsRowsSkeleton } from "@/components/settings/settings-rows-skeleton";
import { SettingsSection } from "@/components/settings/settings-section";
import { Button } from "@/components/ui/button";
import useReorderMailAccounts from "@/hooks/mutations/mail/use-reorder-mail-accounts";
import useMailAccounts from "@/hooks/queries/mail/use-mail-accounts";
import type { MailAccount } from "@/types/mail";
import { MailAccountDialog } from "./mail-account-dialog";
import { MailAccountRow } from "./mail-account-row";
import { MailAccountSortableItem } from "./mail-account-sortable-item";

export function MailAccountsSettings() {
  const { t } = useTranslation();
  const {
    data: accounts,
    isPending,
    isError,
  } = useMailAccounts({
    poll: true,
  });
  const { reorder } = useReorderMailAccounts();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<MailAccount>();

  const openDialog = (account?: MailAccount) => {
    setEditing(account);
    setDialogOpen(true);
  };

  const move = (from: number, to: number) => {
    if (!accounts || to < 0 || to >= accounts.length || from === to) return;
    reorder(moveItem(accounts, from, to));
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
          <SortableList
            ids={accounts.map((account) => account.id)}
            onMove={move}
          >
            {accounts.map((account, index) => (
              <MailAccountSortableItem
                key={account.id}
                id={account.id}
                handleLabel={t("mail:accounts.dragAria", {
                  label: account.label,
                })}
                disabled={accounts.length < 2}
              >
                <MailAccountRow
                  account={account}
                  onEdit={openDialog}
                  onMoveUp={
                    index > 0 ? () => move(index, index - 1) : undefined
                  }
                  onMoveDown={
                    index < accounts.length - 1
                      ? () => move(index, index + 1)
                      : undefined
                  }
                />
              </MailAccountSortableItem>
            ))}
          </SortableList>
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
