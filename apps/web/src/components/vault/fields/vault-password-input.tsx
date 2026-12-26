import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Input } from "@/components/ui/input";

type VaultPasswordInputProps = {
  id: string;
  value: string;
  onChange: (value: string) => void;
  autoFocus?: boolean;
  required?: boolean;
  invalid?: boolean;
  describedBy?: string;
};

/**
 * `new-password` keeps browsers from filling or saving vault secrets. The
 * revealed state is local, so it resets when the form unmounts on lock.
 */
export function VaultPasswordInput({
  id,
  value,
  onChange,
  autoFocus,
  required,
  invalid,
  describedBy,
}: VaultPasswordInputProps) {
  const { t } = useTranslation();
  const [show, setShow] = useState(false);

  return (
    <div className="relative">
      <Input
        id={id}
        type={show ? "text" : "password"}
        autoComplete="new-password"
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        className="font-mono [&_input]:pe-9"
        value={value}
        autoFocus={autoFocus}
        required={required}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        onChange={(event) => onChange(event.target.value)}
      />
      <button
        type="button"
        onClick={() => setShow((previous) => !previous)}
        className="touch-hitbox absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={show ? t("vault:password.hide") : t("vault:password.show")}
        aria-pressed={show}
        aria-controls={id}
      >
        {show ? (
          <EyeOff size={16} aria-hidden />
        ) : (
          <Eye size={16} aria-hidden />
        )}
      </button>
    </div>
  );
}
