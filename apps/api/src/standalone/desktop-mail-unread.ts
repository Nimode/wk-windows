import { eq } from "drizzle-orm";
import db from "../database";
import { mailAccountTable } from "../database/schema";
import { mailAccountOrder } from "../mail/account-order";
import { countInboxUnreadByAccount } from "../mail/inbox-unread-by-account";

/**
 * Unread INBOX mail for the tray tooltip: the total over every local account,
 * and one entry per enabled account in the user's order. Only labels and
 * counts leave this function; the desktop app has a single local user.
 */
export async function getDesktopMailUnread() {
  const [accounts, unread] = await Promise.all([
    db
      .select({ id: mailAccountTable.id, label: mailAccountTable.label })
      .from(mailAccountTable)
      .where(eq(mailAccountTable.enabled, true))
      .orderBy(...mailAccountOrder),
    countInboxUnreadByAccount(),
  ]);

  let count = 0;
  for (const value of unread.values()) count += value;

  return {
    count,
    accounts: accounts.map((account) => ({
      label: account.label,
      count: unread.get(account.id) ?? 0,
    })),
  };
}
