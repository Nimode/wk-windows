import { Lock, LockOpen } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { useVaultUnlocked } from "./session/use-vault-unlocked";
import { lockVault } from "./session/vault-session";

/** Header indicator with the "Lock now" button. */
export function VaultLockStatus() {
  const { t } = useTranslation();
  const unlocked = useVaultUnlocked();

  return (
    <div className="flex items-center gap-2">
      <span
        role="status"
        className="flex items-center gap-1 text-muted-foreground text-xs"
      >
        {unlocked ? (
          <LockOpen className="size-3.5" aria-hidden />
        ) : (
          <Lock className="size-3.5" aria-hidden />
        )}
        {unlocked ? t("vault:status.unlocked") : t("vault:status.locked")}
      </span>
      {unlocked ? (
        <Button type="button" size="xs" variant="outline" onClick={lockVault}>
          <Lock aria-hidden />
          {t("vault:status.lockNow")}
        </Button>
      ) : null}
    </div>
  );
}
