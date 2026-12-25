import { useNavigate } from "@tanstack/react-router";
import { NotebookPen } from "lucide-react";
import { useTranslation } from "react-i18next";
import { QUICK_NOTE_MAX_LENGTH } from "@/components/quick-notes/quick-note-limits";
import { Button } from "@/components/ui/button";
import useCreateQuickNote from "@/hooks/mutations/quick-note/use-create-quick-note";
import useActiveWorkspace from "@/hooks/queries/workspace/use-active-workspace";
import { toast } from "@/lib/toast";
import type { MailMessage } from "@/types/mail";
import { formatMailAddress } from "./format-mail-address";

type MailSaveToQuickNoteButtonProps = {
  message: Pick<MailMessage, "id" | "subject" | "fromName" | "fromAddress">;
};

/** Keeps a mail as a quick note that links back to it. */
export function MailSaveToQuickNoteButton({
  message,
}: MailSaveToQuickNoteButtonProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: workspace } = useActiveWorkspace();
  const { mutate: create, isPending } = useCreateQuickNote();

  const save = () => {
    const content = t("quickNotes:fromMail.content", {
      subject: message.subject || t("mail:list.noSubject"),
      from: formatMailAddress({
        name: message.fromName,
        address: message.fromAddress,
      }),
    }).slice(0, QUICK_NOTE_MAX_LENGTH);
    create(
      { content, sourceMailMessageId: message.id },
      {
        onSuccess: () =>
          toast.success(t("quickNotes:toast.savedFromMail"), {
            icon: NotebookPen,
            action: workspace
              ? {
                  label: t("quickNotes:toast.openQuickNotes"),
                  onClick: () =>
                    void navigate({
                      to: "/dashboard/workspace/$workspaceId/quick-notes",
                      params: { workspaceId: workspace.id },
                    }),
                }
              : undefined,
          }),
      },
    );
  };

  return (
    <Button
      variant="ghost"
      size="xs"
      disabled={isPending}
      className="text-muted-foreground"
      onClick={save}
    >
      <NotebookPen aria-hidden="true" />
      {t("quickNotes:fromMail.action")}
    </Button>
  );
}
