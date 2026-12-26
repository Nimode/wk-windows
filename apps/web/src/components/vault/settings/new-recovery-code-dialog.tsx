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
  rewrapForNewRecoveryCode,
  type VaultKeyMaterial,
  WrongVaultSecretError,
} from "../crypto/vault-key-material";
import { VaultPasswordInput } from "../fields/vault-password-input";
import { RecoveryCodeNotice } from "../setup/recovery-code-notice";

type NewRecoveryCodeDialogProps = {
  material: VaultKeyMaterial;
  onClose: () => void;
};

type Pending = { recoveryCode: string; wrappedKeyRecovery: string };

/**
 * The new code is saved only after the user confirms they stored it, so
 * closing early keeps the old code working.
 */
export function NewRecoveryCodeDialog({
  material,
  onClose,
}: NewRecoveryCodeDialogProps) {
  const { t } = useTranslation();
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState<Pending>();
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const { mutateAsync: updateKey } = useUpdateVaultKey();

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!password || working) return;
    setWorking(true);
    setError(null);
    try {
      setPending(await rewrapForNewRecoveryCode(material, password));
      setPassword("");
    } catch (cause) {
      setError(
        cause instanceof WrongVaultSecretError
          ? t("vault:unlock.wrong")
          : t("vault:newCode.failed"),
      );
    } finally {
      setWorking(false);
    }
  };

  const save = async () => {
    if (!pending) return;
    try {
      await updateKey({ wrappedKeyRecovery: pending.wrappedKeyRecovery });
      toast.success(t("vault:newCode.done"));
      onClose();
    } catch {
      toast.error(t("vault:newCode.failed"));
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !working && onClose()}>
      <DialogPopup className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("vault:settings.newRecoveryCode")}</DialogTitle>
        </DialogHeader>
        {pending ? (
          <DialogPanel>
            <RecoveryCodeNotice
              recoveryCode={pending.recoveryCode}
              onConfirmed={() => void save()}
            />
          </DialogPanel>
        ) : (
          <form className="contents" onSubmit={handleSubmit}>
            <DialogPanel>
              <div className="flex flex-col gap-4">
                <p className="text-muted-foreground text-sm">
                  {t("vault:newCode.description")}
                </p>
                <Field>
                  <FieldLabel htmlFor="vault-new-code-password">
                    {t("vault:fields.masterPassword")}
                  </FieldLabel>
                  <VaultPasswordInput
                    id="vault-new-code-password"
                    value={password}
                    onChange={setPassword}
                    autoFocus
                    required
                  />
                </Field>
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
              <Button type="submit" disabled={working || !password}>
                {working
                  ? t("vault:newCode.pending")
                  : t("vault:newCode.submit")}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogPopup>
    </Dialog>
  );
}
