import { and, eq, type SQL, sql } from "drizzle-orm";
import db from "../../database";
import { mailMessageTable } from "../../database/schema";

const countWhere = (condition: SQL | undefined) =>
  sql<number>`count(*) filter (where ${condition})`.mapWith(Number);

/** Counts for the view switch, in one scan of the user's mail. */
export async function getMailViewCounts(userId: string, accountId?: string) {
  const conditions: SQL[] = [eq(mailMessageTable.userId, userId)];
  if (accountId) conditions.push(eq(mailMessageTable.accountId, accountId));
  const inbox = eq(mailMessageTable.folder, "inbox");

  const [row] = await db
    .select({
      inboxUnread: countWhere(and(inbox, eq(mailMessageTable.isRead, false))),
      starred: countWhere(and(inbox, eq(mailMessageTable.isFlagged, true))),
      trash: countWhere(eq(mailMessageTable.folder, "trash")),
    })
    .from(mailMessageTable)
    .where(and(...conditions));

  return {
    inboxUnread: row?.inboxUnread ?? 0,
    starred: row?.starred ?? 0,
    trash: row?.trash ?? 0,
  };
}
