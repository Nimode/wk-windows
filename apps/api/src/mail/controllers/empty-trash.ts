import { and, eq, type SQL } from "drizzle-orm";
import db from "../../database";
import { mailMessageTable } from "../../database/schema";
import { applyMailMessageAction } from "./apply-message-action";
import { findOwnedAccount } from "./find-owned-account";

/**
 * Permanently deletes every Trash message WK knows of, for one account or
 * all of the user's accounts: \Deleted plus UID EXPUNGE of exactly those
 * UIDs. The folder itself and mail WK never synced are left alone.
 */
export async function emptyMailTrash(userId: string, accountId?: string) {
  const conditions: SQL[] = [
    eq(mailMessageTable.userId, userId),
    eq(mailMessageTable.folder, "trash"),
  ];
  if (accountId) {
    await findOwnedAccount(userId, accountId);
    conditions.push(eq(mailMessageTable.accountId, accountId));
  }
  const rows = await db
    .select({ id: mailMessageTable.id })
    .from(mailMessageTable)
    .where(and(...conditions));

  return applyMailMessageAction(
    userId,
    "deleteForever",
    rows.map((row) => row.id),
  );
}
