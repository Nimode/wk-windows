import { useTranslation } from "react-i18next";
import { ConfirmDialog } from "@/components/settings/confirm-dialog";

type MailDeleteForeverDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  count: number;
  pending: boolean;
  onConfirm: () => void;
};

/** Permanent deletion always asks first: the server cannot undo it. */
export function MailDeleteForeverDialog({
  open,
  onOpenChange,
  count,
  pending,
  onConfirm,
}: MailDeleteForeverDialogProps) {
  const { t } = useTranslation();

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t("mail:trash.deleteForeverTitle", { count })}
      description={t("mail:trash.deleteForeverDescription")}
      confirmLabel={t("mail:actions.deleteForever")}
      pendingLabel={t("mail:trash.deleting")}
      pending={pending}
      onConfirm={onConfirm}
    />
  );
}
