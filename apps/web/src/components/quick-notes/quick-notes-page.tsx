import { useState } from "react";
import { useTranslation } from "react-i18next";
import WorkspaceLayout from "@/components/common/workspace-layout";
import PageTitle from "@/components/page-title";
import { cn } from "@/lib/cn";
import type { QuickNote, QuickNoteStatus } from "@/types/quick-note";
import { ConvertQuickNoteDialog } from "./convert-quick-note-dialog";
import { QuickNoteCapture } from "./quick-note-capture";
import { QuickNoteClearDoneButton } from "./quick-note-clear-done-button";
import { QuickNoteList } from "./quick-note-list";

type QuickNotesPageProps = { workspaceId: string };

/** Quick notes belong to the user; the workspace only hosts the page. */
export function QuickNotesPage({ workspaceId }: QuickNotesPageProps) {
  const { t } = useTranslation();
  const [status, setStatus] = useState<QuickNoteStatus>("open");
  const [converting, setConverting] = useState<QuickNote>();

  const tabs: Array<{ value: QuickNoteStatus; label: string }> = [
    { value: "open", label: t("quickNotes:tabs.open") },
    { value: "done", label: t("quickNotes:tabs.done") },
  ];

  return (
    <>
      <PageTitle title={t("quickNotes:title")} />
      <WorkspaceLayout title={t("quickNotes:title")}>
        <div className="h-full min-h-0 overflow-y-auto">
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-6 lg:px-8">
            <QuickNoteCapture />
            <div className="flex min-h-8 items-center justify-between gap-2">
              <fieldset className="inline-flex items-center gap-0.5 rounded-lg bg-muted/70 p-0.5">
                <legend className="sr-only">
                  {t("quickNotes:tabs.label")}
                </legend>
                {tabs.map((tab) => (
                  <button
                    key={tab.value}
                    type="button"
                    aria-pressed={status === tab.value}
                    onClick={() => setStatus(tab.value)}
                    className={cn(
                      "flex min-h-6.5 cursor-pointer items-center rounded-md px-2.5 font-medium text-[13px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring any-pointer-coarse:min-h-11",
                      status === tab.value
                        ? "bg-background text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </fieldset>
              {status === "done" ? <QuickNoteClearDoneButton /> : null}
            </div>
            <QuickNoteList
              status={status}
              workspaceId={workspaceId}
              onConvert={setConverting}
            />
          </div>
        </div>
      </WorkspaceLayout>
      {converting ? (
        <ConvertQuickNoteDialog
          key={converting.id}
          note={converting}
          workspaceId={workspaceId}
          onClose={() => setConverting(undefined)}
        />
      ) : null}
    </>
  );
}
