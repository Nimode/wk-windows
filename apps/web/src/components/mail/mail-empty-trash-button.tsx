import { Trash2Icon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ConfirmDialog } from "@/components/settings/confirm-dialog";
import { Button } from "@/components/ui/button";
import useEmptyMailTrash from "@/hooks/mutations/mail/use-empty-mail-trash";

type MailEmptyTrashButtonProps = {
  /** Empties only this account's Trash; all accounts when undefined. */
  accountId?: string;
  accountLabel?: string;
  disabled?: boolean;
};

export function MailEmptyTrashButton({
  accountId,
  accountLabel,
  disabled,
}: MailEmptyTrashButtonProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { mutate, isPending } = useEmptyMailTrash();

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="xs"
        disabled={disabled || isPending}
        className="text-destructive-foreground"
        onClick={() => setOpen(true)}
      >
        <Trash2Icon aria-hidden="true" />
        {isPending ? t("mail:trash.emptying") : t("mail:trash.empty")}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={
          accountLabel
            ? t("mail:trash.emptyAccountTitle", { label: accountLabel })
            : t("mail:trash.emptyAllTitle")
        }
        description={t("mail:trash.emptyDescription")}
        confirmLabel={t("mail:trash.empty")}
        pendingLabel={t("mail:trash.emptying")}
        pending={isPending}
        onConfirm={() => mutate(accountId, { onSettled: () => setOpen(false) })}
      />
    </>
  );
}
