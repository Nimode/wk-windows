import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { MailAccountField } from "./mail-account-field";
import {
  isMailSyncInterval,
  MAIL_SYNC_INTERVALS,
  type MailAccountFormState,
} from "./mail-account-form-state";

type MailAccountSyncFieldsProps = {
  state: MailAccountFormState;
  disabled?: boolean;
  onChange: (state: MailAccountFormState) => void;
};

export function MailAccountSyncFields({
  state,
  disabled,
  onChange,
}: MailAccountSyncFieldsProps) {
  const { t } = useTranslation();
  const intervalId = useId();
  const enabledId = useId();

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <MailAccountField id={intervalId} label={t("mail:accounts.interval")}>
        <Select
          value={String(state.syncIntervalMinutes)}
          disabled={disabled}
          onValueChange={(value) => {
            const minutes = Number(value);
            if (isMailSyncInterval(minutes)) {
              onChange({ ...state, syncIntervalMinutes: minutes });
            }
          }}
        >
          <SelectTrigger id={intervalId} size="sm">
            <SelectValue>
              {t("mail:accounts.intervalOption", {
                minutes: state.syncIntervalMinutes,
              })}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {MAIL_SYNC_INTERVALS.map((minutes) => (
              <SelectItem key={minutes} value={String(minutes)}>
                {t("mail:accounts.intervalOption", { minutes })}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </MailAccountField>
      <div className="flex items-center gap-2 sm:pt-6">
        <Switch
          id={enabledId}
          checked={state.enabled}
          disabled={disabled}
          onCheckedChange={(enabled) => onChange({ ...state, enabled })}
        />
        <Label htmlFor={enabledId}>{t("mail:accounts.enabled")}</Label>
      </div>
    </div>
  );
}
