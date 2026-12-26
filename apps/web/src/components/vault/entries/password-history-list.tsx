import { Copy } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";
import { copySecret } from "../clipboard/copy-to-clipboard";
import type { PasswordHistoryItem } from "../crypto/vault-secret";

/** Earlier passwords stay masked; copying them clears the clipboard later. */
export function PasswordHistoryList({
  history,
}: {
  history: PasswordHistoryItem[];
}) {
  const { t, i18n } = useTranslation();
  if (history.length === 0) return null;

  const copy = async (password: string) => {
    try {
      await copySecret(password);
      toast.success(t("vault:toast.passwordCopied"), {
        description: t("vault:toast.clearHint"),
      });
    } catch {
      toast.error(t("vault:toast.copyFailed"));
    }
  };

  return (
    <section className="flex flex-col gap-1.5">
      <h3 className="font-medium text-sm">{t("vault:dialog.history")}</h3>
      <ul className="flex flex-col divide-y rounded-md border">
        {history.map((item) => (
          <li
            key={item.changedAt}
            className="flex items-center justify-between gap-2 px-3 py-1.5 text-sm"
          >
            <span className="font-mono text-muted-foreground">••••••••</span>
            <span className="flex-1 text-muted-foreground text-xs">
              {t("vault:dialog.historyChangedAt", {
                date: new Date(item.changedAt).toLocaleString(i18n.language),
              })}
            </span>
            <Button
              type="button"
              size="xs"
              variant="ghost"
              onClick={() => void copy(item.password)}
            >
              <Copy aria-hidden />
              {t("vault:dialog.historyCopy")}
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
