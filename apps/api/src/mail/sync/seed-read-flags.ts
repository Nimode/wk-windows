import { and, desc, eq } from "drizzle-orm";
import db from "../../database";
import { mailMessageTable } from "../../database/schema";
import { INBOX_PATH } from "../folders";
import type { MailImapClient } from "../imap/mail-imap-client";
import { runFolderOperation } from "../imap/run-folder-operation";
import { MAIL_RECONCILE_MAX_UIDS } from "../limits";

/**
 * Mail read in WK before two-way sync existed was never marked \Seen on the
 * server, so the first flag reconcile would turn it unread again. Once per
 * mailbox, before that reconcile, those messages are marked \Seen instead.
 */
export async function seedReadFlags(
  client: MailImapClient,
  accountId: string,
  uidValidity: number,
): Promise<void> {
  const rows = await db
    .select({ uid: mailMessageTable.uid })
    .from(mailMessageTable)
    .where(
      and(
        eq(mailMessageTable.accountId, accountId),
        eq(mailMessageTable.folder, "inbox"),
        eq(mailMessageTable.uidValidity, uidValidity),
        eq(mailMessageTable.isRead, true),
      ),
    )
    .orderBy(desc(mailMessageTable.uid))
    .limit(MAIL_RECONCILE_MAX_UIDS);
  if (rows.length === 0) return;

  await runFolderOperation(
    client,
    { path: INBOX_PATH, uidValidity, uids: rows.map((row) => row.uid) },
    { kind: "flag", flag: "\\Seen", add: true },
  );
}
