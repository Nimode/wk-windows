import { and, eq } from "drizzle-orm";
import db from "../../database";
import { mailMessageTable } from "../../database/schema";
import { mailMessageNotFound } from "./get-message";
import { mailMessageSummaryColumns } from "./list-messages";

/** Local read state only; the mail server's \Seen flag is never touched. */
export async function setMailMessageRead(
  userId: string,
  messageId: string,
  isRead: boolean,
) {
  const [message] = await db
    .update(mailMessageTable)
    .set({ isRead })
    .where(
      and(
        eq(mailMessageTable.id, messageId),
        eq(mailMessageTable.userId, userId),
      ),
    )
    .returning(mailMessageSummaryColumns);

  if (!message) throw mailMessageNotFound();
  return message;
}
