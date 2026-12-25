import { and, count, eq, type SQL } from "drizzle-orm";
import db from "../database";
import { mailMessageTable } from "../database/schema";

/**
 * Unread INBOX mail per account in one grouped query; trash is not counted.
 * Accounts without unread mail are missing from the map. Without `userId`
 * every local account is counted (the single-user desktop shell).
 */
export async function countInboxUnreadByAccount(userId?: string) {
  const conditions: SQL[] = [
    eq(mailMessageTable.folder, "inbox"),
    eq(mailMessageTable.isRead, false),
  ];
  if (userId) conditions.push(eq(mailMessageTable.userId, userId));

  const rows = await db
    .select({ accountId: mailMessageTable.accountId, count: count() })
    .from(mailMessageTable)
    .where(and(...conditions))
    .groupBy(mailMessageTable.accountId);

  return new Map(rows.map((row) => [row.accountId, Number(row.count)]));
}
