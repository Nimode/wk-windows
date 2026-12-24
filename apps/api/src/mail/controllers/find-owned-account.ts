import { and, eq } from "drizzle-orm";
import db from "../../database";
import { mailAccountTable } from "../../database/schema";
import { ApiError } from "../../errors/api-error";

/** Loads a mail account of this user; anyone else's account is not found. */
export async function findOwnedAccount(userId: string, accountId: string) {
  const [account] = await db
    .select()
    .from(mailAccountTable)
    .where(
      and(
        eq(mailAccountTable.id, accountId),
        eq(mailAccountTable.userId, userId),
      ),
    )
    .limit(1);

  if (!account) {
    throw new ApiError(404, {
      message: "Mail account not found",
      code: "MAIL_ACCOUNT_NOT_FOUND",
    });
  }
  return account;
}
