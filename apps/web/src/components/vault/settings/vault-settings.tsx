import { KeySquare, LifeBuoy, RotateCcwKey } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import type { VaultKeyMaterial } from "../crypto/vault-key-material";
import { ChangeMasterPasswordDialog } from "./change-master-password-dialog";
import { NewRecoveryCodeDialog } from "./new-recovery-code-dialog";
import { RecoveryResetDialog } from "./recovery-reset-dialog";

type OpenDialog = "change" | "reset" | "newCode" | null;

export function VaultSettings({ material }: { material: VaultKeyMaterial }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<OpenDialog>(null);
  const close = () => setOpen(null);

  return (
    <section
      aria-labelledby="vault-settings-title"
      className="flex flex-col gap-3 rounded-lg border p-4"
    >
      <h2 id="vault-settings-title" className="font-semibold text-sm">
        {t("vault:settings.title")}
      </h2>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setOpen("change")}
        >
          <KeySquare aria-hidden />
          {t("vault:settings.changePassword")}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setOpen("reset")}
        >
          <LifeBuoy aria-hidden />
          {t("vault:settings.resetWithRecovery")}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setOpen("newCode")}
        >
          <RotateCcwKey aria-hidden />
          {t("vault:settings.newRecoveryCode")}
        </Button>
      </div>
      <ul className="flex list-disc flex-col gap-1.5 ps-5 text-muted-foreground text-sm">
        <li>{t("vault:settings.security")}</li>
        <li>{t("vault:settings.autoLock")}</li>
        <li>{t("vault:settings.autoType")}</li>
        <li>{t("vault:settings.notice")}</li>
      </ul>
      {open === "change" ? (
        <ChangeMasterPasswordDialog material={material} onClose={close} />
      ) : null}
      {open === "reset" ? (
        <RecoveryResetDialog material={material} onClose={close} />
      ) : null}
      {open === "newCode" ? (
        <NewRecoveryCodeDialog material={material} onClose={close} />
      ) : null}
    </section>
  );
}
