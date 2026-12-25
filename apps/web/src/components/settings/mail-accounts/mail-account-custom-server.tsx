import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { MailAccountField } from "./mail-account-field";
import {
  applySecure,
  type MailAccountFormState,
} from "./mail-account-form-state";

type MailAccountCustomServerProps = {
  state: MailAccountFormState;
  disabled?: boolean;
  onChange: (state: MailAccountFormState) => void;
};

/** Editable server settings, including the login name, for a custom server. */
export function MailAccountCustomServer({
  state,
  disabled,
  onChange,
}: MailAccountCustomServerProps) {
  const { t } = useTranslation();
  const hostId = useId();
  const portId = useId();
  const tlsId = useId();
  const usernameId = useId();

  return (
    <div className="grid gap-3 sm:grid-cols-[1fr_6rem]">
      <MailAccountField id={hostId} label={t("mail:accounts.host")}>
        <Input
          id={hostId}
          size="sm"
          autoComplete="off"
          spellCheck={false}
          disabled={disabled}
          value={state.host}
          onChange={(event) => onChange({ ...state, host: event.target.value })}
        />
      </MailAccountField>
      <MailAccountField id={portId} label={t("mail:accounts.port")}>
        <Input
          id={portId}
          size="sm"
          inputMode="numeric"
          autoComplete="off"
          disabled={disabled}
          value={state.port}
          onChange={(event) =>
            onChange({ ...state, port: event.target.value.replace(/\D/g, "") })
          }
        />
      </MailAccountField>
      <MailAccountField
        id={usernameId}
        label={t("mail:accounts.username")}
        hint={t("mail:accounts.usernameHint")}
      >
        <Input
          id={usernameId}
          size="sm"
          autoComplete="off"
          spellCheck={false}
          disabled={disabled}
          placeholder={state.email}
          aria-describedby={`${usernameId}-hint`}
          value={state.username}
          onChange={(event) =>
            onChange({ ...state, username: event.target.value })
          }
        />
      </MailAccountField>
      <div className="flex items-center gap-2 pt-6 sm:pt-6">
        <Switch
          id={tlsId}
          checked={state.secure}
          disabled={disabled}
          onCheckedChange={(secure) => onChange(applySecure(state, secure))}
        />
        <Label htmlFor={tlsId}>{t("mail:accounts.tls")}</Label>
      </div>
    </div>
  );
}
