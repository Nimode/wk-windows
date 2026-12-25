import { useId } from "react";
import { SettingsRow } from "@/components/settings/settings-row";
import { Switch } from "@/components/ui/switch";

type MailPreferenceSwitchProps = {
  title: string;
  description: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
};

export function MailPreferenceSwitch({
  title,
  description,
  checked,
  onCheckedChange,
}: MailPreferenceSwitchProps) {
  const id = useId();
  const descriptionId = useId();

  return (
    <SettingsRow
      title={<label htmlFor={id}>{title}</label>}
      description={<span id={descriptionId}>{description}</span>}
    >
      <Switch
        id={id}
        aria-describedby={descriptionId}
        checked={checked}
        onCheckedChange={onCheckedChange}
      />
    </SettingsRow>
  );
}
