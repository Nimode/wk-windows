import { and, eq } from "drizzle-orm";
import db from "../../database";
import { mailAccountTable } from "../../database/schema";
import { MAIL_SYNC_CONCURRENCY } from "../limits";
import { runWithConcurrency } from "../sync/run-with-concurrency";
import { syncMailAccount } from "../sync/sync-account";
import { findOwnedAccount } from "./find-owned-account";
import { listMailAccounts } from "./list-accounts";

/**
 * Syncs one of the user's accounts (paused or not), or all enabled ones,
 * and waits for the result. A sync already running is joined, not repeated.
 */
export async function syncMailNow(userId: string, accountId?: string) {
  const ids = accountId
    ? [(await findOwnedAccount(userId, accountId)).id]
    : (
        await db
          .select({ id: mailAccountTable.id })
          .from(mailAccountTable)
          .where(
            and(
              eq(mailAccountTable.userId, userId),
              eq(mailAccountTable.enabled, true),
            ),
          )
      ).map((row) => row.id);

  await runWithConcurrency(ids, MAIL_SYNC_CONCURRENCY, (id) =>
    syncMailAccount(id),
  );
  return { accounts: await listMailAccounts(userId) };
}
