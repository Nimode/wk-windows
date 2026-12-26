import { useTranslation } from "react-i18next";
import { toast } from "@/lib/toast";
import type { VaultEntrySummary } from "@/types/vault";
import { copySecret, copyText } from "../clipboard/copy-to-clipboard";
import { decryptVaultEntry } from "./use-decrypted-vault-entry";
import { openEntryUrl } from "./open-entry-url";

/** Row actions. The password is decrypted on demand and never kept. */
export function useVaultEntryActions() {
  const { t } = useTranslation();

  const copyUsername = async (entry: VaultEntrySummary) => {
    try {
      await copyText(entry.username);
      toast.success(t("vault:toast.usernameCopied"));
    } catch {
      toast.error(t("vault:toast.copyFailed"));
    }
  };

  const copyPassword = async (entry: VaultEntrySummary) => {
    let password: string;
    try {
      ({
        secret: { password },
      } = await decryptVaultEntry(entry.id));
    } catch {
      toast.error(t("vault:toast.decryptFailed"));
      return;
    }
    try {
      await copySecret(password);
      toast.success(t("vault:toast.passwordCopied"), {
        description: t("vault:toast.clearHint"),
      });
    } catch {
      toast.error(t("vault:toast.copyFailed"));
    }
  };

  const openUrl = async (entry: VaultEntrySummary) => {
    if (!entry.url) return;
    try {
      await openEntryUrl(entry.url);
    } catch {
      toast.error(t("vault:toast.openFailed"));
    }
  };

  return { copyUsername, copyPassword, openUrl };
}
