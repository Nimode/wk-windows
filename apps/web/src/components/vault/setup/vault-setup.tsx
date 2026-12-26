import { ShieldCheck } from "lucide-react";
import { type FormEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import useCreateVaultKey from "@/hooks/mutations/vault/use-create-vault-key";
import { toast } from "@/lib/toast";
import { createVaultKeyMaterial } from "../crypto/vault-key-material";
import { masterPasswordProblem } from "../fields/master-password-rules";
import { NewMasterPasswordFields } from "../fields/new-master-password-fields";

type VaultSetupProps = {
  onCreated: (result: { recoveryCode: string; vaultKey: CryptoKey }) => void;
};

/** First step of the wizard: choose the master password. */
export function VaultSetup({ onCreated }: VaultSetupProps) {
  const { t } = useTranslation();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [working, setWorking] = useState(false);
  const { mutateAsync: createKey } = useCreateVaultKey();
  const problem = masterPasswordProblem(password, confirmation);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
    if (problem || working) return;
    setWorking(true);
    try {
      const { material, recoveryCode, vaultKey } =
        await createVaultKeyMaterial(password);
      await createKey(material);
      setPassword("");
      setConfirmation("");
      onCreated({ recoveryCode, vaultKey });
    } catch {
      toast.error(t("vault:setup.failed"));
    } finally {
      setWorking(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto flex w-full max-w-md flex-col gap-4 rounded-xl border bg-card p-6"
    >
      <div className="flex flex-col gap-1.5">
        <h2 className="flex items-center gap-2 font-semibold text-base">
          <ShieldCheck className="size-4" aria-hidden />
          {t("vault:setup.title")}
        </h2>
        <p className="text-muted-foreground text-sm">
          {t("vault:setup.description")}
        </p>
      </div>
      <NewMasterPasswordFields
        idPrefix="vault-setup"
        password={password}
        confirmation={confirmation}
        onPasswordChange={setPassword}
        onConfirmationChange={setConfirmation}
        problem={problem}
        showProblem={submitted}
        autoFocus
      />
      <p className="rounded-md bg-warning/8 p-3 text-sm text-warning-foreground">
        {t("vault:setup.warning")}
      </p>
      <Button type="submit" disabled={working}>
        {working ? t("vault:setup.pending") : t("vault:setup.submit")}
      </Button>
    </form>
  );
}
