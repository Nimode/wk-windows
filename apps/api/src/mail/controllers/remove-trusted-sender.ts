import { and, eq } from "drizzle-orm";
import db from "../../database";
import { mailTrustedSenderTable } from "../../database/schema";
import { ApiError } from "../../errors/api-error";

export async function removeTrustedSender(userId: string, id: string) {
  const [deleted] = await db
    .delete(mailTrustedSenderTable)
    .where(
      and(
        eq(mailTrustedSenderTable.id, id),
        eq(mailTrustedSenderTable.userId, userId),
      ),
    )
    .returning({ id: mailTrustedSenderTable.id });
  if (!deleted) {
    throw new ApiError(404, {
      message: "Trusted sender not found",
      code: "MAIL_TRUSTED_SENDER_NOT_FOUND",
    });
  }
  return { success: true };
}
