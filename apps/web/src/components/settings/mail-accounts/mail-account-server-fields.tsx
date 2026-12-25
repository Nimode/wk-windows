import { MailAccountCustomServer } from "./mail-account-custom-server";
import type { MailAccountFormState } from "./mail-account-form-state";
import { MailAccountPresetServer } from "./mail-account-preset-server";

type MailAccountServerFieldsProps = {
  state: MailAccountFormState;
  disabled?: boolean;
  onChange: (state: MailAccountFormState) => void;
};

// Presets need nothing beyond the address and the code, so their server
// settings are shown read-only. A login name can only be entered for a custom
// server, where it is actually needed.
export function MailAccountServerFields({
  state,
  disabled,
  onChange,
}: MailAccountServerFieldsProps) {
  if (state.provider !== "custom") {
    return (
      <MailAccountPresetServer
        state={state}
        disabled={disabled}
        onCustomize={() => onChange({ ...state, provider: "custom" })}
      />
    );
  }
  return (
    <MailAccountCustomServer
      state={state}
      disabled={disabled}
      onChange={onChange}
    />
  );
}
