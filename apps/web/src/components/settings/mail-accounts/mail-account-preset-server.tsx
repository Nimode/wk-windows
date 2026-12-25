import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import type { MailAccountFormState } from "./mail-account-form-state";

type MailAccountPresetServerProps = {
  state: MailAccountFormState;
  disabled?: boolean;
  onCustomize: () => void;
};

/** Read-only server settings of a preset; presets always log in with the address. */
export function MailAccountPresetServer({
  state,
  disabled,
  onCustomize,
}: MailAccountPresetServerProps) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
      <div className="min-w-0 space-y-0.5">
        <p className="break-all">
          {t("mail:accounts.presetServer", {
            host: state.host,
            port: state.port,
            security: state.secure
              ? t("mail:accounts.securityTls")
              : t("mail:accounts.securityPlain"),
          })}
        </p>
        <p>{t("mail:accounts.presetLogin")}</p>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="xs"
        disabled={disabled}
        onClick={onCustomize}
      >
        {t("mail:accounts.useCustomServer")}
      </Button>
    </div>
  );
}
