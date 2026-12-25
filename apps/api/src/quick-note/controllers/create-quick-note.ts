import { and, eq } from "drizzle-orm";
import db from "../../database";
import { mailMessageTable, quickNoteTable } from "../../database/schema";
import { mailMessageNotFound } from "../../mail/controllers/get-message";
import type { CreateQuickNoteInput } from "../schema";
import { getQuickNote } from "./get-quick-note";

async function assertOwnedMailMessage(userId: string, messageId: string) {
  const [message] = await db
    .select({ id: mailMessageTable.id })
    .from(mailMessageTable)
    .where(
      and(
        eq(mailMessageTable.id, messageId),
        eq(mailMessageTable.userId, userId),
      ),
    )
    .limit(1);
  if (!message) throw mailMessageNotFound();
}

export async function createQuickNote(
  userId: string,
  { content, sourceMailMessageId }: CreateQuickNoteInput,
) {
  if (sourceMailMessageId) {
    await assertOwnedMailMessage(userId, sourceMailMessageId);
  }
  const [created] = await db
    .insert(quickNoteTable)
    .values({ userId, content, sourceMailMessageId })
    .returning({ id: quickNoteTable.id });
  if (!created) throw new Error("Quick note insert returned no row");
  return getQuickNote(userId, created.id);
}
