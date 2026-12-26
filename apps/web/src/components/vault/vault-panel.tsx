import { useState } from "react";
import { useTranslation } from "react-i18next";
import useVaultKey from "@/hooks/queries/vault/use-vault-key";
import { VaultEntriesView } from "./entries/vault-entries-view";
import { useVaultUnlocked } from "./session/use-vault-unlocked";
import { unlockVaultSession } from "./session/vault-session";
import { VaultSettings } from "./settings/vault-settings";
import { RecoveryCodeNotice } from "./setup/recovery-code-notice";
import { VaultSetup } from "./setup/vault-setup";
import { VaultRecoveryResetForm } from "./unlock/vault-recovery-reset-form";
import { VaultUnlockForm } from "./unlock/vault-unlock-form";

type JustCreated = { recoveryCode: string; vaultKey: CryptoKey };

/** Not set up → wizard; locked → unlock; unlocked → entries and settings. */
export function VaultPanel({ workspaceId }: { workspaceId: string }) {
  const { t } = useTranslation();
  const { data, isPending, isError } = useVaultKey();
  const unlocked = useVaultUnlocked();
  const [justCreated, setJustCreated] = useState<JustCreated>();
  const [resetting, setResetting] = useState(false);

  if (isPending) {
    return (
      <p role="status" className="text-muted-foreground text-sm">
        {t("vault:dialog.loading")}
      </p>
    );
  }
  if (isError || !data) {
    return (
      <p role="alert" className="text-destructive text-sm">
        {t("vault:loadError")}
      </p>
    );
  }

  if (justCreated) {
    return (
      <RecoveryCodeNotice
        recoveryCode={justCreated.recoveryCode}
        onConfirmed={() => {
          unlockVaultSession(justCreated.vaultKey);
          setJustCreated(undefined);
        }}
      />
    );
  }

  if (!data.configured || !data.key) {
    return <VaultSetup onCreated={setJustCreated} />;
  }

  if (!unlocked) {
    return (
      <div className="mx-auto w-full max-w-md rounded-xl border bg-card p-6">
        {resetting ? (
          <VaultRecoveryResetForm
            material={data.key}
            onDone={() => setResetting(false)}
            onCancel={() => setResetting(false)}
          />
        ) : (
          <VaultUnlockForm
            material={data.key}
            onUseRecoveryCode={() => setResetting(true)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <VaultEntriesView workspaceId={workspaceId} />
      <VaultSettings material={data.key} />
    </div>
  );
}
