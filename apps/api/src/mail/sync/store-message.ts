import { and, eq, ne } from "drizzle-orm";
import db from "../../database";
import { mailAttachmentTable, mailMessageTable } from "../../database/schema";
import type { MailFolderRole } from "../folders";
import type { AttachmentPart } from "./collect-attachments";
import type { ParsedMailRecord } from "./parse-message";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

type OwningAccount = { id: string; userId: string };

/** Server flags, when they were fetched with the message. */
export type StoredMailRecord = ParsedMailRecord & {
  isRead?: boolean;
  isFlagged?: boolean;
};

async function insertAttachments(
  tx: Transaction,
  mailMessageId: string,
  attachments: AttachmentPart[],
) {
  if (attachments.length === 0) return;
  await tx
    .insert(mailAttachmentTable)
    .values(
      attachments.map((attachment) => ({ mailMessageId, ...attachment })),
    );
}

/**
 * Stores one fetched message of one mailbox. After a UIDVALIDITY reset the
 * same mail comes back under new UIDs; a row of that mailbox with the same
 * Message-ID is moved to the new UID instead of duplicated.
 */
export async function storeMessage(
  account: OwningAccount,
  uidValidity: number,
  record: StoredMailRecord,
  folder: MailFolderRole = "inbox",
): Promise<void> {
  await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: mailMessageTable.id })
      .from(mailMessageTable)
      .where(
        and(
          eq(mailMessageTable.accountId, account.id),
          eq(mailMessageTable.folder, folder),
          eq(mailMessageTable.uidValidity, uidValidity),
          eq(mailMessageTable.uid, record.uid),
        ),
      )
      .limit(1);
    if (existing) return;

    if (record.messageId) {
      const [previous] = await tx
        .select({ id: mailMessageTable.id })
        .from(mailMessageTable)
        .where(
          and(
            eq(mailMessageTable.accountId, account.id),
            eq(mailMessageTable.folder, folder),
            eq(mailMessageTable.messageId, record.messageId),
            ne(mailMessageTable.uidValidity, uidValidity),
          ),
        )
        .limit(1);

      if (previous) {
        await tx
          .update(mailMessageTable)
          .set({
            uid: record.uid,
            uidValidity,
            ...(record.isRead === undefined ? {} : { isRead: record.isRead }),
            ...(record.isFlagged === undefined
              ? {}
              : { isFlagged: record.isFlagged }),
          })
          .where(eq(mailMessageTable.id, previous.id));
        // Part numbers can differ between copies; keep the server's view.
        await tx
          .delete(mailAttachmentTable)
          .where(eq(mailAttachmentTable.mailMessageId, previous.id));
        await insertAttachments(tx, previous.id, record.attachments);
        return;
      }
    }

    const { attachments, ...message } = record;
    const [inserted] = await tx
      .insert(mailMessageTable)
      .values({
        ...message,
        accountId: account.id,
        userId: account.userId,
        folder,
        uidValidity,
        hasAttachments: attachments.length > 0,
      })
      .onConflictDoNothing()
      .returning({ id: mailMessageTable.id });

    if (inserted) await insertAttachments(tx, inserted.id, attachments);
  });
}
