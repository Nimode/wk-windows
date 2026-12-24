import { PaperclipIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import useOpenMailAttachment from "@/hooks/mutations/mail/use-open-mail-attachment";
import type { MailAttachment } from "@/types/mail";
import { formatAttachmentSize } from "./format-attachment-size";

type MailAttachmentListProps = {
  messageId: string;
  attachments: MailAttachment[];
};

export function MailAttachmentList({
  messageId,
  attachments,
}: MailAttachmentListProps) {
  const { t } = useTranslation();
  const { mutate: open, isPending, variables } = useOpenMailAttachment();

  if (attachments.length === 0) return null;

  return (
    <section aria-label={t("mail:detail.attachments")}>
      <ul className="flex flex-wrap gap-2">
        {attachments.map((attachment) => {
          const opening =
            isPending && variables?.attachment.id === attachment.id;
          return (
            <li key={attachment.id}>
              <button
                type="button"
                disabled={opening}
                aria-label={t("mail:detail.openAttachment", {
                  filename: attachment.filename,
                })}
                onClick={() => open({ messageId, attachment })}
                className="flex max-w-64 cursor-pointer items-center gap-2 rounded-lg border border-border bg-background px-2.5 py-1.5 text-left text-xs outline-none transition-colors hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-progress disabled:opacity-64"
              >
                <PaperclipIcon
                  aria-hidden="true"
                  className="size-3.5 shrink-0 text-muted-foreground"
                />
                <span className="min-w-0 truncate">{attachment.filename}</span>
                <span className="shrink-0 text-muted-foreground">
                  {opening
                    ? t("mail:detail.opening")
                    : attachment.size > 0
                      ? formatAttachmentSize(attachment.size)
                      : null}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
