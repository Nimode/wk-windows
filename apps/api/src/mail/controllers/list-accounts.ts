import { eq } from "drizzle-orm";
import db from "../../database";
import { mailAccountTable } from "../../database/schema";
import { mailAccountOrder } from "../account-order";
import { countInboxUnreadByAccount } from "../inbox-unread-by-account";
import { serializeMailAccount } from "../serialize-account";

/** The user's accounts in their order, each with its unread INBOX count. */
export async function listMailAccounts(userId: string) {
  const [rows, unread] = await Promise.all([
    db
      .select()
      .from(mailAccountTable)
      .where(eq(mailAccountTable.userId, userId))
      .orderBy(...mailAccountOrder),
    countInboxUnreadByAccount(userId),
  ]);

  return rows.map((row) => ({
    ...serializeMailAccount(row),
    inboxUnread: unread.get(row.id) ?? 0,
  }));
}
