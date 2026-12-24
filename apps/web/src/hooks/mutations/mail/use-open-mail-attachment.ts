import { useMutation } from "@tanstack/react-query";
import i18n from "i18next";
import openMailAttachment from "@/fetchers/mail/open-mail-attachment";
import { toast } from "@/lib/toast";
import type { MailAttachment } from "@/types/mail";

type OpenMailAttachmentInput = {
  messageId: string;
  attachment: MailAttachment;
};

function useOpenMailAttachment() {
  return useMutation({
    mutationFn: ({ messageId, attachment }: OpenMailAttachmentInput) =>
      openMailAttachment(messageId, attachment.id),
    onSuccess: ({ revealed }, { attachment }) => {
      if (revealed) {
        toast.info(
          i18n.t("mail:detail.attachmentRevealed", {
            filename: attachment.filename,
          }),
        );
      }
    },
    onError: (error) => {
      toast.error(
        error instanceof Error && error.message
          ? `${i18n.t("mail:detail.attachmentFailed")}: ${error.message}`
          : i18n.t("mail:detail.attachmentFailed"),
      );
    },
  });
}

export default useOpenMailAttachment;
