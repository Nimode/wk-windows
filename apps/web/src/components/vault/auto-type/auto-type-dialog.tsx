import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Dialog,
  DialogDescription,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "@/components/ui/dialog";
import useVaultKey from "@/hooks/queries/vault/use-vault-key";
import useActiveWorkspace from "@/hooks/queries/workspace/use-active-workspace";
import { useVaultUnlocked } from "../session/use-vault-unlocked";
import { VaultRecoveryResetForm } from "../unlock/vault-recovery-reset-form";
import { VaultUnlockForm } from "../unlock/vault-unlock-form";
import type { AutoTypeRequest } from "./auto-type-bridge";
import { AutoTypePicker } from "./auto-type-picker";

type AutoTypeDialogProps = {
  request: AutoTypeRequest;
  /** `typed` is true once the shell was asked to type. */
  onClose: (typed: boolean) => void;
};

/** Unlock first if needed, then pick an entry for the current workspace. */
export function AutoTypeDialog({ request, onClose }: AutoTypeDialogProps) {
  const { t } = useTranslation();
  const { data: workspace } = useActiveWorkspace();
  const { data: keyState, isPending } = useVaultKey();
  const unlocked = useVaultUnlocked();
  const [resetting, setResetting] = useState(false);
  const target = request.title || t("vault:autoType.untitled");

  const notice = (text: string) => (
    <DialogPanel>
      <p className="text-muted-foreground text-sm">{text}</p>
    </DialogPanel>
  );

  let body: ReactNode;
  if (isPending) body = notice(t("vault:dialog.loading"));
  else if (!keyState?.configured || !keyState.key) {
    body = notice(t("vault:autoType.notSetUp"));
  } else if (!workspace) body = notice(t("vault:autoType.noWorkspace"));
  else if (!unlocked) {
    body = (
      <DialogPanel>
        {resetting ? (
          <VaultRecoveryResetForm
            material={keyState.key}
            onDone={() => setResetting(false)}
            onCancel={() => setResetting(false)}
          />
        ) : (
          <VaultUnlockForm
            material={keyState.key}
            onUseRecoveryCode={() => setResetting(true)}
          />
        )}
      </DialogPanel>
    );
  } else {
    body = (
      <AutoTypePicker
        workspaceId={workspace.id}
        requestId={request.requestId}
        title={request.title}
        onDone={() => onClose(true)}
        onCancel={() => onClose(false)}
      />
    );
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose(false)}>
      <DialogPopup className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("vault:autoType.title")}</DialogTitle>
          <DialogDescription className="truncate">
            {t("vault:autoType.target", { title: target })}
          </DialogDescription>
        </DialogHeader>
        {body}
      </DialogPopup>
    </Dialog>
  );
}
