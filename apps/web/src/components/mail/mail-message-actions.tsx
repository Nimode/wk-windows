import {
  ArchiveRestoreIcon,
  MailIcon,
  MailOpenIcon,
  StarIcon,
  StarOffIcon,
  Trash2Icon,
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import useApplyMailAction from "@/hooks/mutations/mail/use-apply-mail-action";
import type { MailMessage, MailMessageAction } from "@/types/mail";
import { MailDeleteForeverDialog } from "./mail-delete-forever-dialog";
import { MailSaveToQuickNoteButton } from "./mail-save-to-quick-note-button";

type MailMessageActionsProps = {
  message: Pick<
    MailMessage,
    | "id"
    | "folder"
    | "isRead"
    | "isFlagged"
    | "subject"
    | "fromName"
    | "fromAddress"
  >;
  /** Called once the message left the open view (moved or deleted). */
  onRemoved: () => void;
};

const LEAVES_VIEW: ReadonlySet<MailMessageAction> = new Set([
  "delete",
  "restore",
  "deleteForever",
]);

export function MailMessageActions({
  message,
  onRemoved,
}: MailMessageActionsProps) {
  const { t } = useTranslation();
  const { mutate, isPending } = useApplyMailAction();
  const [confirmForever, setConfirmForever] = useState(false);

  const run = (action: MailMessageAction) => {
    mutate({
      action,
      ids: [message.id],
      silent: !LEAVES_VIEW.has(action),
    });
    if (LEAVES_VIEW.has(action)) onRemoved();
  };

  if (message.folder === "trash") {
    return (
      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="xs"
          disabled={isPending}
          className="text-muted-foreground"
          onClick={() => run("restore")}
        >
          <ArchiveRestoreIcon aria-hidden="true" />
          {t("mail:actions.restore")}
        </Button>
        <Button
          variant="ghost"
          size="xs"
          disabled={isPending}
          className="text-destructive-foreground"
          onClick={() => setConfirmForever(true)}
        >
          <Trash2Icon aria-hidden="true" />
          {t("mail:actions.deleteForever")}
        </Button>
        <MailDeleteForeverDialog
          open={confirmForever}
          onOpenChange={setConfirmForever}
          count={1}
          pending={isPending}
          onConfirm={() => {
            setConfirmForever(false);
            run("deleteForever");
          }}
        />
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1">
      <MailSaveToQuickNoteButton message={message} />
      <Button
        variant="ghost"
        size="xs"
        disabled={isPending}
        className="text-muted-foreground"
        onClick={() => run(message.isRead ? "markUnread" : "markRead")}
      >
        {message.isRead ? (
          <MailIcon aria-hidden="true" />
        ) : (
          <MailOpenIcon aria-hidden="true" />
        )}
        {message.isRead
          ? t("mail:actions.markUnread")
          : t("mail:actions.markRead")}
      </Button>
      <Button
        variant="ghost"
        size="xs"
        disabled={isPending}
        aria-pressed={message.isFlagged}
        className="text-muted-foreground"
        onClick={() => run(message.isFlagged ? "unstar" : "star")}
      >
        {message.isFlagged ? (
          <StarOffIcon aria-hidden="true" />
        ) : (
          <StarIcon aria-hidden="true" />
        )}
        {message.isFlagged ? t("mail:actions.unstar") : t("mail:actions.star")}
      </Button>
      <Button
        variant="ghost"
        size="xs"
        disabled={isPending}
        className="text-muted-foreground"
        onClick={() => run("delete")}
      >
        <Trash2Icon aria-hidden="true" />
        {t("mail:actions.delete")}
      </Button>
    </div>
  );
}
