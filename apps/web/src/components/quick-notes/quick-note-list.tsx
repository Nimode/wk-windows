import { CircleCheckBig, NotebookPen } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { flattenQuickNotes } from "@/hooks/queries/quick-note/quick-note-pages";
import useQuickNotes from "@/hooks/queries/quick-note/use-quick-notes";
import type { QuickNote, QuickNoteStatus } from "@/types/quick-note";
import { QuickNoteItem } from "./quick-note-item";

type QuickNoteListProps = {
  status: QuickNoteStatus;
  workspaceId: string;
  onConvert: (note: QuickNote) => void;
};

export function QuickNoteList({
  status,
  workspaceId,
  onConvert,
}: QuickNoteListProps) {
  const { t } = useTranslation();
  const query = useQuickNotes(status);
  const notes = flattenQuickNotes(query.data);

  if (query.isPending) {
    return (
      <p role="status" className="px-3 py-6 text-muted-foreground text-sm">
        {t("common:empty.loading")}
      </p>
    );
  }

  if (query.isError && !query.data) {
    return (
      <div className="flex flex-col items-start gap-3 px-3 py-6">
        <p role="alert" className="text-muted-foreground text-sm">
          {t("quickNotes:loadError")}
        </p>
        <Button variant="outline" onClick={() => void query.refetch()}>
          {t("common:error.tryAgain")}
        </Button>
      </div>
    );
  }

  if (notes.length === 0) {
    const Icon = status === "open" ? NotebookPen : CircleCheckBig;
    return (
      <div className="flex flex-col items-center gap-1 px-6 py-16 text-center">
        <Icon
          aria-hidden="true"
          className="mb-1 size-5 text-muted-foreground/50"
        />
        <p className="text-muted-foreground text-sm">
          {status === "open"
            ? t("quickNotes:empty.open")
            : t("quickNotes:empty.done")}
        </p>
        {status === "open" ? (
          <p className="text-muted-foreground/70 text-xs">
            {t("quickNotes:empty.openHint")}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <ul
        aria-label={
          status === "open"
            ? t("quickNotes:tabs.open")
            : t("quickNotes:tabs.done")
        }
        className="flex flex-col gap-0.5"
      >
        {notes.map((note) => (
          <QuickNoteItem
            key={note.id}
            note={note}
            workspaceId={workspaceId}
            onConvert={onConvert}
          />
        ))}
      </ul>
      {query.hasNextPage ? (
        <Button
          variant="ghost"
          size="sm"
          className="self-center text-muted-foreground"
          disabled={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          {t("quickNotes:loadMore")}
        </Button>
      ) : null}
    </div>
  );
}
