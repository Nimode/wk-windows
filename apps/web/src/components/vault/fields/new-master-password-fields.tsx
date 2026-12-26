import { useTranslation } from "react-i18next";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  MASTER_PASSWORD_MIN_LENGTH,
  type MasterPasswordProblem,
} from "./master-password-rules";
import { PasswordStrengthMeter } from "./password-strength-meter";
import { VaultPasswordInput } from "./vault-password-input";

type NewMasterPasswordFieldsProps = {
  idPrefix: string;
  password: string;
  confirmation: string;
  onPasswordChange: (value: string) => void;
  onConfirmationChange: (value: string) => void;
  problem: MasterPasswordProblem | null;
  showProblem: boolean;
  autoFocus?: boolean;
};

/** New master password, its confirmation and the strength meter. */
export function NewMasterPasswordFields({
  idPrefix,
  password,
  confirmation,
  onPasswordChange,
  onConfirmationChange,
  problem,
  showProblem,
  autoFocus,
}: NewMasterPasswordFieldsProps) {
  const { t } = useTranslation();
  const problemId = `${idPrefix}-problem`;
  const visibleProblem = showProblem ? problem : null;

  return (
    <>
      <Field>
        <FieldLabel htmlFor={`${idPrefix}-password`}>
          {t("vault:fields.newPassword")}
        </FieldLabel>
        <VaultPasswordInput
          id={`${idPrefix}-password`}
          value={password}
          onChange={onPasswordChange}
          autoFocus={autoFocus}
          required
          invalid={visibleProblem === "tooShort"}
          describedBy={visibleProblem ? problemId : undefined}
        />
        <PasswordStrengthMeter password={password} />
      </Field>
      <Field>
        <FieldLabel htmlFor={`${idPrefix}-confirm`}>
          {t("vault:fields.confirmPassword")}
        </FieldLabel>
        <VaultPasswordInput
          id={`${idPrefix}-confirm`}
          value={confirmation}
          onChange={onConfirmationChange}
          required
          invalid={visibleProblem === "mismatch"}
          describedBy={visibleProblem ? problemId : undefined}
        />
      </Field>
      {visibleProblem ? (
        <p id={problemId} role="alert" className="text-destructive text-sm">
          {visibleProblem === "tooShort"
            ? t("vault:fields.tooShort", { min: MASTER_PASSWORD_MIN_LENGTH })
            : t("vault:fields.mismatch")}
        </p>
      ) : null}
    </>
  );
}
