import { type FormEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import useUpdateVaultKey from "@/hooks/mutations/vault/use-update-vault-key";
import { toast } from "@/lib/toast";
import { isRecoveryCodeComplete } from "../crypto/recovery-code";
import {
  rewrapForNewPassword,
  type VaultKeyMaterial,
  WrongVaultSecretError,
} from "../crypto/vault-key-material";
import { masterPasswordProblem } from "../fields/master-password-rules";
import { NewMasterPasswordFields } from "../fields/new-master-password-fields";
import { unlockVaultSession } from "../session/vault-session";

type VaultRecoveryResetFormProps = {
  material: VaultKeyMaterial;
  onDone: () => void;
  onCancel: () => void;
};

/** Sets a new master password with the recovery code; unlocks on success. */
export function VaultRecoveryResetForm({
  material,
  onDone,
  onCancel,
}: VaultRecoveryResetFormProps) {
  const { t } = useTranslation();
  const [code, setCode] = useState("");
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
    if (!isRecoveryCodeComplete(code)) {
      setError(t("vault:reset.incomplete"));
      return;
    }
    if (problem || working) return;
    setWorking(true);
    try {
      const { wrappedKeyPassword, vaultKey } = await rewrapForNewPassword(
        material,
        { kind: "recovery", value: code },
        password,
      );
      await updateKey({ wrappedKeyPassword });
      setCode("");
      setPassword("");
      setConfirmation("");
      unlockVaultSession(vaultKey);
      toast.success(t("vault:reset.done"));
      onDone();
    } catch (cause) {
      setError(
        cause instanceof WrongVaultSecretError
          ? t("vault:reset.wrong")
          : t("vault:reset.failed"),
      );
    } finally {
      setWorking(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <h2 className="font-semibold text-base">{t("vault:reset.title")}</h2>
        <p className="text-muted-foreground text-sm">
          {t("vault:reset.description")}
        </p>
      </div>
      <Field>
        <FieldLabel htmlFor="vault-reset-code">
          {t("vault:reset.code")}
        </FieldLabel>
        <Input
          id="vault-reset-code"
          autoComplete="off"
          spellCheck={false}
          autoCapitalize="characters"
          className="font-mono uppercase"
          placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"
          value={code}
          autoFocus
          onChange={(event) => setCode(event.target.value)}
        />
      </Field>
      <NewMasterPasswordFields
        idPrefix="vault-reset"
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
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          {t("common:actions.cancel")}
        </Button>
        <Button type="submit" disabled={working}>
          {working ? t("vault:reset.pending") : t("vault:reset.submit")}
        </Button>
      </div>
    </form>
  );
}
