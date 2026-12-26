import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";
import { passwordStrength } from "../crypto/password-strength";

const LABEL_KEYS = [
  "vault:strength.veryWeak",
  "vault:strength.weak",
  "vault:strength.fair",
  "vault:strength.strong",
  "vault:strength.veryStrong",
] as const;

const COLORS = [
  "bg-destructive",
  "bg-destructive",
  "bg-warning",
  "bg-success",
  "bg-success",
];

export function PasswordStrengthMeter({ password }: { password: string }) {
  const { t } = useTranslation();
  const score = passwordStrength(password);
  const label = t(LABEL_KEYS[score]);

  return (
    <div className="flex items-center gap-2">
      <div
        role="meter"
        aria-label={t("vault:strength.label")}
        aria-valuemin={0}
        aria-valuemax={4}
        aria-valuenow={password ? score : 0}
        aria-valuetext={password ? label : undefined}
        className="flex flex-1 gap-1"
      >
        {[0, 1, 2, 3].map((segment) => (
          <span
            key={segment}
            className={cn(
              "h-1 flex-1 rounded-full bg-muted",
              password && segment < Math.max(score, 1) && COLORS[score],
            )}
          />
        ))}
      </div>
      <span className="min-w-12 text-right text-muted-foreground text-xs">
        {password ? label : ""}
      </span>
    </div>
  );
}
