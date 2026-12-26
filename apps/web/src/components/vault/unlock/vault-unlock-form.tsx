import { LockKeyhole } from "lucide-react";
import { type FormEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  unlockVaultKey,
  type VaultKeyMaterial,
  WrongVaultSecretError,
} from "../crypto/vault-key-material";
import { VaultPasswordInput } from "../fields/vault-password-input";
import { unlockVaultSession } from "../session/vault-session";

type VaultUnlockFormProps = {
  material: VaultKeyMaterial;
  onUseRecoveryCode: () => void;
  onUnlocked?: () => void;
};

export function VaultUnlockForm({
  material,
  onUseRecoveryCode,
  onUnlocked,
}: VaultUnlockFormProps) {
  const { t } = useTranslation();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!password || working) return;
    setWorking(true);
    setError(null);
    try {
      const key = await unlockVaultKey(material, {
        kind: "password",
        value: password,
      });
      setPassword("");
      unlockVaultSession(key);
      onUnlocked?.();
    } catch (cause) {
      setError(
        cause instanceof WrongVaultSecretError
          ? t("vault:unlock.wrong")
          : t("vault:unlock.failed"),
      );
    } finally {
      setWorking(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <h2 className="flex items-center gap-2 font-semibold text-base">
          <LockKeyhole className="size-4" aria-hidden />
          {t("vault:unlock.title")}
        </h2>
        <p className="text-muted-foreground text-sm">
          {t("vault:unlock.description")}
        </p>
      </div>
      <Field>
        <FieldLabel htmlFor="vault-unlock-password">
          {t("vault:fields.masterPassword")}
        </FieldLabel>
        <VaultPasswordInput
          id="vault-unlock-password"
          value={password}
          onChange={setPassword}
          autoFocus
          required
          invalid={Boolean(error)}
          describedBy={error ? "vault-unlock-error" : undefined}
        />
      </Field>
      {error ? (
        <p
          id="vault-unlock-error"
          role="alert"
          className="text-destructive text-sm"
        >
          {error}
        </p>
      ) : null}
      <Button type="submit" disabled={working || !password}>
        {working ? t("vault:unlock.pending") : t("vault:unlock.submit")}
      </Button>
      <Button type="button" variant="link" onClick={onUseRecoveryCode}>
        {t("vault:settings.resetWithRecovery")}
      </Button>
    </form>
  );
}
