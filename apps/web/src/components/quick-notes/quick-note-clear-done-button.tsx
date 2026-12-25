import { Trash2Icon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ConfirmDialog } from "@/components/settings/confirm-dialog";
import { Button } from "@/components/ui/button";
import useClearDoneQuickNotes from "@/hooks/mutations/quick-note/use-clear-done-quick-notes";

/** Deleting every completed note always asks first. */
export function QuickNoteClearDoneButton() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { mutate: clearDone, isPending } = useClearDoneQuickNotes();

  return (
    <>
      <Button
        variant="ghost"
        size="xs"
        className="text-muted-foreground"
        disabled={isPending}
        onClick={() => setOpen(true)}
      >
        <Trash2Icon aria-hidden="true" />
        {t("quickNotes:clearDone.button")}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={t("quickNotes:clearDone.title")}
        description={t("quickNotes:clearDone.description")}
        confirmLabel={t("quickNotes:clearDone.confirm")}
        pending={isPending}
        onConfirm={() => {
          setOpen(false);
          clearDone();
        }}
      />
    </>
  );
}
