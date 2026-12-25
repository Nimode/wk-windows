import { and, asc, eq } from "drizzle-orm";
import db from "../../database";
import { mailAccountTable } from "../../database/schema";
import { ApiError } from "../../errors/api-error";
import { accountOrderProblem } from "../validate-account-order";
import { listMailAccounts } from "./list-accounts";

/**
 * Stores the user's account order. `ids` must be exactly the user's account
 * ids; anything else is rejected without changing the order.
 */
export async function reorderMailAccounts(
  userId: string,
  ids: readonly string[],
) {
  await db.transaction(async (tx) => {
    // Locked so a concurrent add or delete cannot slip past the check.
    const owned = await tx
      .select({ id: mailAccountTable.id })
      .from(mailAccountTable)
      .where(eq(mailAccountTable.userId, userId))
      .orderBy(asc(mailAccountTable.id))
      .for("update");

    const problem = accountOrderProblem(
      ids,
      owned.map((row) => row.id),
    );
    if (problem) {
      throw new ApiError(400, {
        message: problem,
        code: "MAIL_ACCOUNT_ORDER_INVALID",
      });
    }

    for (const [sortOrder, id] of ids.entries()) {
      await tx
        .update(mailAccountTable)
        .set({ sortOrder })
        .where(
          and(eq(mailAccountTable.id, id), eq(mailAccountTable.userId, userId)),
        );
    }
  });

  return listMailAccounts(userId);
}
