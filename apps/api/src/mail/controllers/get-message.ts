import { and, asc, eq } from "drizzle-orm";
import db from "../../database";
import { mailAttachmentTable, mailMessageTable } from "../../database/schema";
import { ApiError } from "../../errors/api-error";
import { mailMessageSummaryColumns } from "./list-messages";

export function mailMessageNotFound() {
  return new ApiError(404, {
    message: "Mail message not found",
    code: "MAIL_MESSAGE_NOT_FOUND",
  });
}

export async function getMailMessage(userId: string, messageId: string) {
  const [message] = await db
    .select({
      ...mailMessageSummaryColumns,
      toAddresses: mailMessageTable.toAddresses,
      ccAddresses: mailMessageTable.ccAddresses,
      html: mailMessageTable.html,
      text: mailMessageTable.text,
      htmlTruncated: mailMessageTable.htmlTruncated,
      textTruncated: mailMessageTable.textTruncated,
      oversized: mailMessageTable.oversized,
    })
    .from(mailMessageTable)
    .where(
      and(
        eq(mailMessageTable.id, messageId),
        eq(mailMessageTable.userId, userId),
      ),
    )
    .limit(1);
  if (!message) throw mailMessageNotFound();

  const attachments = await db
    .select({
      id: mailAttachmentTable.id,
      filename: mailAttachmentTable.filename,
      contentType: mailAttachmentTable.contentType,
      size: mailAttachmentTable.size,
    })
    .from(mailAttachmentTable)
    .where(eq(mailAttachmentTable.mailMessageId, message.id))
    .orderBy(asc(mailAttachmentTable.partId), asc(mailAttachmentTable.id));

  return { ...message, attachments };
}
