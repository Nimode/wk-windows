import { useTranslation } from "react-i18next";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import useGetProjects from "@/hooks/queries/project/use-get-projects";

const NO_PROJECT = "__none__";

type EntryProjectFieldProps = {
  workspaceId: string;
  projectId: string | null;
  onChange: (projectId: string | null) => void;
};

export function EntryProjectField({
  workspaceId,
  projectId,
  onChange,
}: EntryProjectFieldProps) {
  const { t } = useTranslation();
  const { data: projects = [] } = useGetProjects({ workspaceId });
  const options = [
    { value: NO_PROJECT, label: t("vault:dialog.noProject") },
    ...projects.map((project) => ({ value: project.id, label: project.name })),
  ];
  const value = projectId ?? NO_PROJECT;
  const selected = options.find((option) => option.value === value);

  return (
    <Field>
      <FieldLabel>{t("vault:dialog.project")}</FieldLabel>
      <Select
        items={options}
        value={value}
        onValueChange={(next) => {
          if (typeof next === "string") {
            onChange(next === NO_PROJECT ? null : next);
          }
        }}
      >
        <SelectTrigger
          aria-label={t("vault:dialog.project")}
          className="w-full"
        >
          <SelectValue>
            {selected?.label ?? t("vault:dialog.noProject")}
          </SelectValue>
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
  );
}
