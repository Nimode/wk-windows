import { and, eq } from "drizzle-orm";
import db from "../../database";
import { mailAccountTable } from "../../database/schema";
import { ApiError } from "../../errors/api-error";
import { setSyncBacklog } from "../sync/sync-backlog";

/** Deletes the account; its stored messages and attachments cascade. */
export async function deleteMailAccount(userId: string, accountId: string) {
  const [deleted] = await db
    .delete(mailAccountTable)
    .where(
      and(
        eq(mailAccountTable.id, accountId),
        eq(mailAccountTable.userId, userId),
      ),
    )
    .returning({ id: mailAccountTable.id });

  if (!deleted) {
    throw new ApiError(404, {
      message: "Mail account not found",
      code: "MAIL_ACCOUNT_NOT_FOUND",
    });
  }
  setSyncBacklog(deleted.id, false);
  return { success: true };
}
