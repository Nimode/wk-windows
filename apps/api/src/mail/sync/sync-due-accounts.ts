import { eq } from "drizzle-orm";
import db from "../../database";
import { mailAccountTable } from "../../database/schema";
import { withJobLease } from "../../scheduler/leader-lock";
import { MAIL_SYNC_CONCURRENCY } from "../limits";
import { isAccountDue } from "./is-account-due";
import { runWithConcurrency } from "./run-with-concurrency";
import { syncMailAccount } from "./sync-account";
import { hasSyncBacklog } from "./sync-backlog";
import { isRunning } from "./sync-guard";

export const MAIL_SYNC_LEASE = "mail-sync";
const LEASE_MS = 10 * 60 * 1000;

async function runDueSyncs(): Promise<{ degraded: boolean }> {
  let accounts: Array<{
    id: string;
    enabled: boolean;
    lastSyncAt: Date | null;
    syncIntervalMinutes: number;
    lastSyncErrorCode: string | null;
  }>;
  try {
    accounts = await db
      .select({
        id: mailAccountTable.id,
        enabled: mailAccountTable.enabled,
        lastSyncAt: mailAccountTable.lastSyncAt,
        syncIntervalMinutes: mailAccountTable.syncIntervalMinutes,
        lastSyncErrorCode: mailAccountTable.lastSyncErrorCode,
      })
      .from(mailAccountTable)
      .where(eq(mailAccountTable.enabled, true));
  } catch (error) {
    console.error("mail: could not load accounts to sync", error);
    return { degraded: true };
  }

  const now = new Date();
  const due = accounts.filter(
    (account) =>
      !isRunning(account.id) &&
      isAccountDue(account, now, hasSyncBacklog(account.id)),
  );

  // A mailbox rejecting its login is the user's to fix, not a job failure,
  // so per-account errors stay on the account and never fail the tick.
  await runWithConcurrency(due, MAIL_SYNC_CONCURRENCY, (account) =>
    syncMailAccount(account.id).catch((error) => {
      console.error(`mail: sync of account ${account.id} crashed`, error);
    }),
  );
  return { degraded: false };
}

/** Scheduler entry: syncs every enabled account whose interval has passed. */
export function syncDueMailAccounts(): Promise<{ degraded: boolean }> {
  return withJobLease(
    MAIL_SYNC_LEASE,
    runDueSyncs,
    () => ({ degraded: false }),
    {
      leaseMs: LEASE_MS,
    },
  );
}
