import { type FormEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import useUpdateVaultKey from "@/hooks/mutations/vault/use-update-vault-key";
import { toast } from "@/lib/toast";
import {
  rewrapForNewPassword,
  type VaultKeyMaterial,
  WrongVaultSecretError,
} from "../crypto/vault-key-material";
import { masterPasswordProblem } from "../fields/master-password-rules";
import { NewMasterPasswordFields } from "../fields/new-master-password-fields";
import { VaultPasswordInput } from "../fields/vault-password-input";

type ChangeMasterPasswordDialogProps = {
  material: VaultKeyMaterial;
  onClose: () => void;
};

/** Re-wraps the vault key; entries and the recovery code stay as they are. */
export function ChangeMasterPasswordDialog({
  material,
  onClose,
}: ChangeMasterPasswordDialogProps) {
  const { t } = useTranslation();
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const { mutateAsync: updateKey } = useUpdateVaultKey();
  const problem = masterPasswordProblem(password, confirmation);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
    setError(null);
    if (problem || working || !current) return;
    setWorking(true);
    try {
      const { wrappedKeyPassword } = await rewrapForNewPassword(
        material,
        { kind: "password", value: current },
        password,
      );
      await updateKey({ wrappedKeyPassword });
      toast.success(t("vault:change.done"));
      onClose();
    } catch (cause) {
      setError(
        cause instanceof WrongVaultSecretError
          ? t("vault:unlock.wrong")
          : t("vault:change.failed"),
      );
    } finally {
      setWorking(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !working && onClose()}>
      <DialogPopup className="sm:max-w-md">
        <form className="contents" onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>{t("vault:settings.changePassword")}</DialogTitle>
          </DialogHeader>
          <DialogPanel>
            <div className="flex flex-col gap-4">
              <Field>
                <FieldLabel htmlFor="vault-change-current">
                  {t("vault:fields.currentPassword")}
                </FieldLabel>
                <VaultPasswordInput
                  id="vault-change-current"
                  value={current}
                  onChange={setCurrent}
                  autoFocus
                  required
                />
              </Field>
              <NewMasterPasswordFields
                idPrefix="vault-change"
                password={password}
                confirmation={confirmation}
                onPasswordChange={setPassword}
                onConfirmationChange={setConfirmation}
                problem={problem}
                showProblem={submitted}
              />
              {error ? (
                <p role="alert" className="text-destructive text-sm">
                  {error}
                </p>
              ) : null}
            </div>
          </DialogPanel>
          <DialogFooter>
            <DialogClose
              render={<Button type="button" variant="outline" />}
              disabled={working}
            >
              {t("common:actions.cancel")}
            </DialogClose>
            <Button type="submit" disabled={working}>
              {working ? t("vault:change.pending") : t("vault:change.submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogPopup>
    </Dialog>
  );
}
