import { Link } from "@tanstack/react-router";
import {
  ListTodoIcon,
  MailIcon,
  PencilIcon,
  RotateCcwIcon,
  SquareArrowOutUpRightIcon,
  Trash2Icon,
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { isPendingQuickNote } from "@/hooks/mutations/quick-note/optimistic-quick-notes";
import useDeleteQuickNote from "@/hooks/mutations/quick-note/use-delete-quick-note";
import useUpdateQuickNote from "@/hooks/mutations/quick-note/use-update-quick-note";
import { cn } from "@/lib/cn";
import { formatDateTime, formatRelativeTime } from "@/lib/format";
import type { QuickNote } from "@/types/quick-note";
import { QuickNoteEditor } from "./quick-note-editor";

type QuickNoteItemProps = {
  note: QuickNote;
  workspaceId: string;
  onConvert: (note: QuickNote) => void;
};

export function QuickNoteItem({
  note,
  workspaceId,
  onConvert,
}: QuickNoteItemProps) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const { mutate: update } = useUpdateQuickNote();
  const { mutate: remove } = useDeleteQuickNote();
  const pending = isPendingQuickNote(note.id);

  const setDone = (isDone: boolean) =>
    update({ id: note.id, changes: { isDone } });

  return (
    <li
      className={cn(
        "group flex gap-3 rounded-lg px-3 py-2.5 hover:bg-accent/40",
        pending && "opacity-60",
      )}
    >
      <Checkbox
        className="mt-0.5"
        checked={note.isDone}
        disabled={pending}
        aria-label={
          note.isDone
            ? t("quickNotes:item.restore")
            : t("quickNotes:item.complete")
        }
        onCheckedChange={(checked) => setDone(checked === true)}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {editing ? (
          <QuickNoteEditor
            initialContent={note.content}
            onCancel={() => setEditing(false)}
            onSave={(content) => {
              update({ id: note.id, changes: { content } });
              setEditing(false);
            }}
          />
        ) : (
          <p
            className={cn(
              "whitespace-pre-wrap break-words text-sm",
              note.isDone && "text-muted-foreground line-through",
            )}
          >
            {note.content}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground text-xs">
          <time
            dateTime={note.createdAt}
            title={formatDateTime(note.createdAt)}
          >
            {formatRelativeTime(note.createdAt)}
          </time>
          {note.sourceMail ? (
            <Link
              to="/dashboard/workspace/$workspaceId/mail"
              params={{ workspaceId }}
              search={{
                account: note.sourceMail.accountId,
                message: note.sourceMail.id,
              }}
              className="inline-flex items-center gap-1 rounded-sm px-1 py-0.5 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <MailIcon aria-hidden="true" className="size-3" />
              {t("quickNotes:item.fromMail")}
            </Link>
          ) : null}
          {note.convertedTask ? (
            <Link
              to="/dashboard/workspace/$workspaceId/project/$projectId/task/$taskId"
              params={{
                workspaceId: note.convertedTask.workspaceId,
                projectId: note.convertedTask.projectId,
                taskId: note.convertedTask.id,
              }}
              title={note.convertedTask.title}
              className="inline-flex items-center gap-1 rounded-sm px-1 py-0.5 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <SquareArrowOutUpRightIcon
                aria-hidden="true"
                className="size-3"
              />
              {t("quickNotes:item.convertedTask")}
            </Link>
          ) : null}
        </div>
      </div>
      {editing ? null : (
        <div className="flex shrink-0 items-start gap-0.5 opacity-100 sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
          {note.isDone ? (
            <Button
              variant="ghost"
              size="icon-xs"
              disabled={pending}
              title={t("quickNotes:item.restore")}
              onClick={() => setDone(false)}
            >
              <RotateCcwIcon aria-hidden="true" />
              <span className="sr-only">{t("quickNotes:item.restore")}</span>
            </Button>
          ) : (
            <>
              <Button
                variant="ghost"
                size="icon-xs"
                disabled={pending}
                title={t("quickNotes:item.edit")}
                onClick={() => setEditing(true)}
              >
                <PencilIcon aria-hidden="true" />
                <span className="sr-only">{t("quickNotes:item.edit")}</span>
              </Button>
              <Button
                variant="ghost"
                size="icon-xs"
                disabled={pending}
                title={t("quickNotes:item.convert")}
                onClick={() => onConvert(note)}
              >
                <ListTodoIcon aria-hidden="true" />
                <span className="sr-only">{t("quickNotes:item.convert")}</span>
              </Button>
            </>
          )}
          <Button
            variant="ghost"
            size="icon-xs"
            disabled={pending}
            title={t("quickNotes:item.delete")}
            className="hover:text-destructive-foreground"
            onClick={() => remove(note.id)}
          >
            <Trash2Icon aria-hidden="true" />
            <span className="sr-only">{t("quickNotes:item.delete")}</span>
          </Button>
        </div>
      )}
    </li>
  );
}
