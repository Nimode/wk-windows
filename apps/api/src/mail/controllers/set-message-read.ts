import { and, eq } from "drizzle-orm";
import db from "../../database";
import { mailMessageTable } from "../../database/schema";
import { ApiError } from "../../errors/api-error";
import { applyMailMessageAction } from "./apply-message-action";
import { mailMessageNotFound } from "./get-message";
import { mailMessageSummaryColumns } from "./list-messages";

/**
 * Marks one message read or unread, in WK and on the mail server. When the
 * message was just opened, the server is only told if the user's
 * sync-on-open setting is on. A refused change is rolled back and fails.
 */
export async function setMailMessageRead(
  userId: string,
  messageId: string,
  isRead: boolean,
  { opened = false }: { opened?: boolean } = {},
) {
  const result = await applyMailMessageAction(
    userId,
    isRead ? "markRead" : "markUnread",
    [messageId],
    { opened },
  );
  const failure = result.outcomes.find((outcome) => !outcome.ok);
  if (failure) {
    throw new ApiError(502, {
      message: failure.message || "The mail server rejected the change",
      code: "MAIL_SYNC_FAILED",
    });
  }

  const [message] = await db
    .select(mailMessageSummaryColumns)
    .from(mailMessageTable)
    .where(
      and(
        eq(mailMessageTable.id, messageId),
        eq(mailMessageTable.userId, userId),
      ),
    )
    .limit(1);
  if (!message) throw mailMessageNotFound();
  return message;
}
