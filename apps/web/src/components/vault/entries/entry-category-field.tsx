import { useTranslation } from "react-i18next";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CUSTOM_CATEGORY, ENTRY_LIMITS } from "./entry-form-values";
import { CATEGORY_LABEL_KEYS, VAULT_CATEGORIES } from "./vault-categories";

type EntryCategoryFieldProps = {
  category: string;
  customCategory: string;
  onCategoryChange: (value: string) => void;
  onCustomCategoryChange: (value: string) => void;
};

/** A built-in category, or "Custom…" with a free-text label. */
export function EntryCategoryField({
  category,
  customCategory,
  onCategoryChange,
  onCustomCategoryChange,
}: EntryCategoryFieldProps) {
  const { t } = useTranslation();
  const options = [
    ...VAULT_CATEGORIES.map((value) => ({
      value,
      label: t(CATEGORY_LABEL_KEYS[value]),
    })),
    { value: CUSTOM_CATEGORY, label: t("vault:categories.custom") },
  ];
  const selected = options.find((option) => option.value === category);

  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <Field className="sm:flex-1">
        <FieldLabel>{t("vault:dialog.category")}</FieldLabel>
        <Select
          items={options}
          value={category}
          onValueChange={(next) => {
            if (typeof next === "string") onCategoryChange(next);
          }}
        >
          <SelectTrigger
            aria-label={t("vault:dialog.category")}
            className="w-full"
          >
            <SelectValue>{selected?.label}</SelectValue>
          </SelectTrigger>
          <SelectPopup>
            {options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectPopup>
        </Select>
      </Field>
      {category === CUSTOM_CATEGORY ? (
        <Field className="sm:flex-1">
          <FieldLabel htmlFor="vault-entry-custom-category">
            {t("vault:dialog.customCategory")}
          </FieldLabel>
          <Input
            id="vault-entry-custom-category"
            autoComplete="off"
            maxLength={ENTRY_LIMITS.category}
            value={customCategory}
            onChange={(event) => onCustomCategoryChange(event.target.value)}
          />
        </Field>
      ) : null}
    </div>
  );
}
