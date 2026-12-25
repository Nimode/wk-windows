import { and, count, eq } from "drizzle-orm";
import db from "../../database";
import { mailMessageTable } from "../../database/schema";

/** Unread INBOX mail; unread mail in the trash does not count. */
export async function getMailUnreadCount(userId: string) {
  const [row] = await db
    .select({ count: count() })
    .from(mailMessageTable)
    .where(
      and(
        eq(mailMessageTable.userId, userId),
        eq(mailMessageTable.folder, "inbox"),
        eq(mailMessageTable.isRead, false),
      ),
    );

  return { count: row?.count ?? 0 };
}
