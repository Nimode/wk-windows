import { and, eq, ne } from "drizzle-orm";
import db from "../../database";
import { mailAttachmentTable, mailMessageTable } from "../../database/schema";
import type { AttachmentPart } from "./collect-attachments";
import type { ParsedMailRecord } from "./parse-message";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

type OwningAccount = { id: string; userId: string };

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
 * Stores one fetched message. After a UIDVALIDITY reset the same mail comes
 * back under new UIDs; a row with the same Message-ID is moved to the new
 * UID instead of duplicated, keeping its local read state.
 */
export async function storeMessage(
  account: OwningAccount,
  uidValidity: number,
  record: ParsedMailRecord,
): Promise<void> {
  await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: mailMessageTable.id })
      .from(mailMessageTable)
      .where(
        and(
          eq(mailMessageTable.accountId, account.id),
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
            eq(mailMessageTable.messageId, record.messageId),
            ne(mailMessageTable.uidValidity, uidValidity),
          ),
        )
        .limit(1);

      if (previous) {
        await tx
          .update(mailMessageTable)
          .set({ uid: record.uid, uidValidity })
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
        uidValidity,
        hasAttachments: attachments.length > 0,
      })
      .onConflictDoNothing()
      .returning({ id: mailMessageTable.id });

    if (inserted) await insertAttachments(tx, inserted.id, attachments);
  });
}
