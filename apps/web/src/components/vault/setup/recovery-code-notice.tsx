import { Copy } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "@/lib/toast";
import { copySecret } from "../clipboard/copy-to-clipboard";

type RecoveryCodeNoticeProps = {
  recoveryCode: string;
  onConfirmed: () => void;
};

/** Shown once: the code is not stored anywhere else in readable form. */
export function RecoveryCodeNotice({
  recoveryCode,
  onConfirmed,
}: RecoveryCodeNoticeProps) {
  const { t } = useTranslation();
  const [saved, setSaved] = useState(false);

  const copy = async () => {
    try {
      await copySecret(recoveryCode);
      toast.success(t("vault:recovery.copied"), {
        description: t("vault:toast.clearHint"),
      });
    } catch {
      toast.error(t("vault:toast.copyFailed"));
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4 rounded-xl border bg-card p-6">
      <div className="flex flex-col gap-1.5">
        <h2 className="font-semibold text-base">{t("vault:recovery.title")}</h2>
        <p className="text-muted-foreground text-sm">
          {t("vault:recovery.description")}
        </p>
      </div>
      <output
        aria-label={t("vault:recovery.codeLabel")}
        className="select-all rounded-md border bg-muted/50 p-3 text-center font-mono text-base tracking-wider"
      >
        {recoveryCode}
      </output>
      <Button type="button" variant="outline" onClick={() => void copy()}>
        <Copy aria-hidden />
        {t("vault:recovery.copy")}
      </Button>
      <p className="rounded-md bg-warning/8 p-3 text-sm text-warning-foreground">
        {t("vault:setup.warning")}
      </p>
      <label className="flex items-center gap-2 text-sm">
        <Checkbox
          checked={saved}
          onCheckedChange={(checked) => setSaved(checked === true)}
        />
        {t("vault:recovery.confirm")}
      </label>
      <Button type="button" disabled={!saved} onClick={onConfirmed}>
        {t("vault:recovery.continue")}
      </Button>
    </div>
  );
}
