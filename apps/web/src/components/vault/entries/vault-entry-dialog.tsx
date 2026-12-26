import { useTranslation } from "react-i18next";
import {
  Dialog,
  DialogHeader,
  DialogPopup,
  DialogTitle,
} from "@/components/ui/dialog";
import { emptyVaultSecret } from "../crypto/vault-secret";
import { emptyEntryForm, entryFormFromEntry } from "./entry-form-values";
import { useDecryptedVaultEntry } from "./use-decrypted-vault-entry";
import { VaultEntryForm } from "./vault-entry-form";

type VaultEntryDialogProps = {
  workspaceId: string;
  /** Edit this entry; create a new one when omitted. */
  entryId?: string;
  onClose: () => void;
};

export function VaultEntryDialog({
  workspaceId,
  entryId,
  onClose,
}: VaultEntryDialogProps) {
  const { t } = useTranslation();
  const decrypted = useDecryptedVaultEntry(entryId);

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogPopup className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {entryId
              ? t("vault:dialog.editTitle")
              : t("vault:dialog.createTitle")}
          </DialogTitle>
        </DialogHeader>
        {!entryId ? (
          <VaultEntryForm
            workspaceId={workspaceId}
            initial={emptyEntryForm}
            previousSecret={emptyVaultSecret}
            onSaved={onClose}
          />
        ) : decrypted.status === "ready" ? (
          <VaultEntryForm
            workspaceId={workspaceId}
            entryId={entryId}
            initial={entryFormFromEntry(decrypted.entry, decrypted.secret)}
            previousSecret={decrypted.secret}
            onSaved={onClose}
          />
        ) : (
          <p
            role={decrypted.status === "error" ? "alert" : "status"}
            className="px-6 pb-6 text-muted-foreground text-sm"
          >
            {decrypted.status === "error"
              ? t("vault:toast.decryptFailed")
              : t("vault:dialog.loading")}
          </p>
        )}
      </DialogPopup>
    </Dialog>
  );
}
