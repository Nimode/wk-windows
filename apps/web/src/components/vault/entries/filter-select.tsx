import { useTranslation } from "react-i18next";
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const ALL = "__all__";

type FilterSelectProps = {
  label: string;
  value: string | undefined;
  options: Array<{ value: string; label: string }>;
  onChange: (value: string | undefined) => void;
};

/** One list filter; "All" clears it. */
export function FilterSelect({
  label,
  value,
  options,
  onChange,
}: FilterSelectProps) {
  const { t } = useTranslation();
  const items = [{ value: ALL, label: t("vault:filters.all") }, ...options];
  const current = value ?? ALL;
  const selected = items.find((item) => item.value === current);

  return (
    <Select
      items={items}
      value={current}
      onValueChange={(next) => {
        if (typeof next === "string") onChange(next === ALL ? undefined : next);
      }}
    >
      <SelectTrigger aria-label={label} className="w-auto min-w-32">
        <SelectValue>
          {value ? selected?.label : `${label}: ${t("vault:filters.all")}`}
        </SelectValue>
      </SelectTrigger>
      <SelectPopup>
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectPopup>
    </Select>
  );
}
