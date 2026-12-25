import { type FormEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { formatMailAddress } from "@/components/mail/format-mail-address";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import useGetProjects from "@/hooks/queries/project/use-get-projects";
import type { QuickNote } from "@/types/quick-note";
import {
  NOTE_TASK_TITLE_MAX_LENGTH,
  buildTaskFromNote,
} from "./build-task-from-note";
import { useConvertQuickNote } from "./use-convert-quick-note";

type ConvertQuickNoteDialogProps = {
  note: QuickNote;
  workspaceId: string;
  onClose: () => void;
};

/** Pick a project and confirm the title; the parent remounts it per note. */
export function ConvertQuickNoteDialog({
  note,
  workspaceId,
  onClose,
}: ConvertQuickNoteDialogProps) {
  const { t } = useTranslation();
  const { data: projects = [], isPending: projectsPending } = useGetProjects({
    workspaceId,
  });
  const [initial] = useState(() =>
    buildTaskFromNote(
      note.content,
      note.sourceMail
        ? {
            subject: note.sourceMail.subject,
            from: formatMailAddress({
              name: note.sourceMail.fromName,
              address: note.sourceMail.fromAddress,
            }),
          }
        : null,
      {
        from: (from) => t("quickNotes:convert.mailFrom", { from }),
        subject: (subject) => t("quickNotes:convert.mailSubject", { subject }),
      },
    ),
  );
  const [title, setTitle] = useState(initial.title);
  const [description, setDescription] = useState(initial.description);
  const [chosenProjectId, setChosenProjectId] = useState<string>();
  const { convert, isPending } = useConvertQuickNote();

  const projectId = chosenProjectId ?? projects[0]?.id;
  const project = projects.find((item) => item.id === projectId);
  const canSubmit = Boolean(project && title.trim()) && !isPending;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!project || !canSubmit) return;
    const converted = await convert({
      note,
      workspaceId,
      projectId: project.id,
      title: title.trim(),
      description: description.trim(),
    });
    if (converted) onClose();
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !isPending) onClose();
      }}
    >
      <DialogPopup className="sm:max-w-lg">
        <form className="contents" onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>{t("quickNotes:convert.title")}</DialogTitle>
          </DialogHeader>
          <DialogPanel>
            <div className="flex flex-col gap-4">
              <Field>
                <FieldLabel>{t("quickNotes:convert.project")}</FieldLabel>
                {projects.length === 0 && !projectsPending ? (
                  <p className="text-muted-foreground text-sm">
                    {t("quickNotes:convert.noProjects")}
                  </p>
                ) : (
                  <Select
                    items={projects.map((item) => ({
                      value: item.id,
                      label: item.name,
                    }))}
                    value={projectId ?? null}
                    onValueChange={(next) => {
                      if (typeof next === "string") setChosenProjectId(next);
                    }}
                  >
                    <SelectTrigger
                      aria-label={t("quickNotes:convert.project")}
                      className="w-full"
                    >
                      <SelectValue>
                        {project?.name ??
                          t("quickNotes:convert.projectPlaceholder")}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectPopup>
                      {projects.map((item) => (
                        <SelectItem key={item.id} value={item.id}>
                          {item.name}
                        </SelectItem>
                      ))}
                    </SelectPopup>
                  </Select>
                )}
              </Field>
              <Field>
                <FieldLabel htmlFor="quick-note-task-title">
                  {t("quickNotes:convert.taskTitle")}
                </FieldLabel>
                <Input
                  id="quick-note-task-title"
                  required
                  autoComplete="off"
                  maxLength={NOTE_TASK_TITLE_MAX_LENGTH}
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="quick-note-task-description">
                  {t("quickNotes:convert.description")}
                </FieldLabel>
                <Textarea
                  id="quick-note-task-description"
                  rows={5}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                />
              </Field>
            </div>
          </DialogPanel>
          <DialogFooter>
            <DialogClose
              render={<Button type="button" variant="outline" />}
              disabled={isPending}
            >
              {t("common:actions.cancel")}
            </DialogClose>
            <Button type="submit" disabled={!canSubmit}>
              {isPending
                ? t("quickNotes:convert.pending")
                : t("quickNotes:convert.submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogPopup>
    </Dialog>
  );
}
