import { Dialog, DialogPanel, DialogPopup } from "@/components/ui/dialog";
import type { VaultKeyMaterial } from "../crypto/vault-key-material";
import { VaultRecoveryResetForm } from "../unlock/vault-recovery-reset-form";

type RecoveryResetDialogProps = {
  material: VaultKeyMaterial;
  onClose: () => void;
};

export function RecoveryResetDialog({
  material,
  onClose,
}: RecoveryResetDialogProps) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogPopup className="sm:max-w-md">
        <DialogPanel>
          <VaultRecoveryResetForm
            material={material}
            onDone={onClose}
            onCancel={onClose}
          />
        </DialogPanel>
      </DialogPopup>
    </Dialog>
  );
}
