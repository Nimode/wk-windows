import { useId } from "react";
import { useTranslation } from "react-i18next";
import {
  MAIL_PROVIDER_HINT_KEYS,
  MAIL_PROVIDER_LABEL_KEYS,
} from "@/components/mail/mail-copy-keys";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { MailProvider } from "@/types/mail";
import { MailAccountField } from "./mail-account-field";
import { MAIL_PROVIDER_ORDER } from "./mail-provider-presets";

type MailAccountProviderFieldProps = {
  value: MailProvider;
  disabled?: boolean;
  onChange: (provider: MailProvider) => void;
};

export function MailAccountProviderField({
  value,
  disabled,
  onChange,
}: MailAccountProviderFieldProps) {
  const { t } = useTranslation();
  const id = useId();

  return (
    <MailAccountField
      id={id}
      label={t("mail:accounts.provider")}
      hint={t(MAIL_PROVIDER_HINT_KEYS[value])}
    >
      <Select
        value={value}
        disabled={disabled}
        onValueChange={(next) => {
          if (next && MAIL_PROVIDER_ORDER.includes(next as MailProvider)) {
            onChange(next as MailProvider);
          }
        }}
      >
        <SelectTrigger id={id} size="sm" aria-describedby={`${id}-hint`}>
          <SelectValue>{t(MAIL_PROVIDER_LABEL_KEYS[value])}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {MAIL_PROVIDER_ORDER.map((provider) => (
            <SelectItem key={provider} value={provider}>
              {t(MAIL_PROVIDER_LABEL_KEYS[provider])}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </MailAccountField>
  );
}
