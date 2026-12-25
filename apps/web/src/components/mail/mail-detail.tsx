import { ArrowLeft } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import useMailMessage from "@/hooks/queries/mail/use-mail-message";
import { formatDateTime } from "@/lib/format";
import {
  formatMailAddress,
  formatMailAddressList,
} from "./format-mail-address";
import { MailAttachmentList } from "./mail-attachment-list";
import { MailBody } from "./mail-body";
import { MailHeaderRow } from "./mail-header-row";
import { MailMessageActions } from "./mail-message-actions";

type MailDetailProps = {
  messageId: string;
  onBack: () => void;
  /** The message was moved or deleted; the pane should close. */
  onRemoved: () => void;
};

export function MailDetail({ messageId, onBack, onRemoved }: MailDetailProps) {
  const { t } = useTranslation();
  const { data: message, isPending, isError } = useMailMessage(messageId);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-border/60 border-b px-4 lg:px-8">
        <Button
          variant="ghost"
          size="xs"
          onClick={onBack}
          className="text-muted-foreground lg:hidden"
        >
          <ArrowLeft aria-hidden="true" />
          {t("mail:detail.back")}
        </Button>
        <span className="hidden lg:block" />
        {message ? (
          <MailMessageActions message={message} onRemoved={onRemoved} />
        ) : null}
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {isPending ? (
          <p role="status" className="p-8 text-muted-foreground text-sm">
            {t("common:empty.loading")}
          </p>
        ) : isError || !message ? (
          <p role="alert" className="p-8 text-muted-foreground text-sm">
            {t("mail:detail.loadError")}
          </p>
        ) : (
          <article className="flex w-full max-w-4xl shrink-0 flex-col gap-4 px-4 py-6 lg:px-8">
            <h2 className="break-words font-semibold text-base text-foreground">
              {message.subject || t("mail:list.noSubject")}
            </h2>
            <dl className="flex flex-col gap-1">
              <MailHeaderRow
                label={t("mail:detail.from")}
                value={formatMailAddress({
                  name: message.fromName,
                  address: message.fromAddress,
                })}
              />
              <MailHeaderRow
                label={t("mail:detail.to")}
                value={formatMailAddressList(message.toAddresses)}
              />
              <MailHeaderRow
                label={t("mail:detail.cc")}
                value={formatMailAddressList(message.ccAddresses)}
              />
              <MailHeaderRow
                label={t("mail:detail.date")}
                value={formatDateTime(message.sentAt)}
              />
            </dl>
            <MailAttachmentList
              messageId={message.id}
              attachments={message.attachments}
            />
            <MailBody key={message.id} message={message} />
          </article>
        )}
      </div>
    </div>
  );
}
