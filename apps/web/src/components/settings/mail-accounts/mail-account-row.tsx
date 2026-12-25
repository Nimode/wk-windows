import {
  ArrowDownIcon,
  ArrowUpIcon,
  MailIcon,
  PauseIcon,
  PencilIcon,
  PlayIcon,
  RefreshCwIcon,
  Trash2Icon,
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { mailErrorKey } from "@/components/mail/mail-copy-keys";
import { ConfirmDialog } from "@/components/settings/confirm-dialog";
import { RowActionsMenu } from "@/components/settings/row-actions-menu";
import { SettingsRow } from "@/components/settings/settings-row";
import { StatusBadge } from "@/components/settings/status-badge";
import useDeleteMailAccount from "@/hooks/mutations/mail/use-delete-mail-account";
import useSyncMail from "@/hooks/mutations/mail/use-sync-mail";
import useUpdateMailAccount from "@/hooks/mutations/mail/use-update-mail-account";
import { formatDateTime, formatRelativeTime } from "@/lib/format";
import type { MailAccount } from "@/types/mail";
import { getMailAccountStatus } from "./get-mail-account-status";

type MailAccountRowProps = {
  account: MailAccount;
  onEdit: (account: MailAccount) => void;
  /** Moves the account one place up; undefined for the first one. */
  onMoveUp?: () => void;
  /** Moves the account one place down; undefined for the last one. */
  onMoveDown?: () => void;
};

export function MailAccountRow({
  account,
  onEdit,
  onMoveUp,
  onMoveDown,
}: MailAccountRowProps) {
  const { t } = useTranslation();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { mutate: update, isPending: updating } = useUpdateMailAccount();
  const { mutate: sync, isPending: syncing } = useSyncMail();
  const { mutateAsync: remove, isPending: removing } = useDeleteMailAccount();
  const status = getMailAccountStatus({
    ...account,
    syncing: account.syncing || syncing,
  });

  const description =
    account.lastSyncStatus === "error" ? (
      <span className="text-destructive-foreground">
        {t(mailErrorKey(account.lastSyncErrorCode))}
        {account.lastSyncError ? (
          <span className="block break-words text-muted-foreground">
            {t("mail:accounts.serverReply", {
              message: account.lastSyncError,
            })}
          </span>
        ) : null}
      </span>
    ) : account.lastSyncAt ? (
      <span title={formatDateTime(account.lastSyncAt)}>
        {account.email} ·{" "}
        {t("mail:accounts.lastSynced", {
          time: formatRelativeTime(account.lastSyncAt),
        })}
      </span>
    ) : (
      account.email
    );

  return (
    <>
      <SettingsRow
        icon={<MailIcon aria-hidden="true" />}
        title={account.label}
        badge={
          <StatusBadge tone={status.tone}>{t(status.labelKey)}</StatusBadge>
        }
        description={description}
        className="ps-2"
      >
        <RowActionsMenu
          label={t("mail:accounts.actions", { label: account.label })}
          actions={[
            {
              id: "edit",
              label: t("mail:accounts.edit"),
              icon: PencilIcon,
              onSelect: () => onEdit(account),
            },
            {
              id: "sync",
              label: t("mail:accounts.syncNow"),
              icon: RefreshCwIcon,
              disabled: syncing,
              onSelect: () => sync(account.id),
            },
            account.enabled
              ? {
                  id: "pause",
                  label: t("mail:accounts.pause"),
                  icon: PauseIcon,
                  disabled: updating,
                  onSelect: () =>
                    update({
                      id: account.id,
                      json: { enabled: false },
                      successMessage: t("mail:accounts.toastPaused"),
                    }),
                }
              : {
                  id: "resume",
                  label: t("mail:accounts.resume"),
                  icon: PlayIcon,
                  disabled: updating,
                  onSelect: () =>
                    update({
                      id: account.id,
                      json: { enabled: true },
                      successMessage: t("mail:accounts.toastResumed"),
                    }),
                },
            {
              id: "move-up",
              label: t("mail:accounts.moveUp"),
              icon: ArrowUpIcon,
              disabled: !onMoveUp,
              onSelect: () => onMoveUp?.(),
            },
            {
              id: "move-down",
              label: t("mail:accounts.moveDown"),
              icon: ArrowDownIcon,
              disabled: !onMoveDown,
              onSelect: () => onMoveDown?.(),
            },
            {
              id: "delete",
              label: t("mail:accounts.delete"),
              icon: Trash2Icon,
              destructive: true,
              onSelect: () => setConfirmDelete(true),
            },
          ]}
        />
      </SettingsRow>
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={t("mail:accounts.deleteTitle", { label: account.label })}
        description={t("mail:accounts.deleteDescription")}
        confirmLabel={t("mail:accounts.delete")}
        pendingLabel={t("mail:accounts.deleting")}
        pending={removing}
        onConfirm={() =>
          void remove(account.id).then(
            () => setConfirmDelete(false),
            () => undefined,
          )
        }
      />
    </>
  );
}
