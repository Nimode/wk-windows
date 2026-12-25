import { and, eq } from "drizzle-orm";
import db from "../../database";
import { quickNoteTable } from "../../database/schema";

/** Deletes every completed note of the user; open notes stay. */
export async function clearDoneQuickNotes(userId: string) {
  const deleted = await db
    .delete(quickNoteTable)
    .where(
      and(eq(quickNoteTable.userId, userId), eq(quickNoteTable.isDone, true)),
    )
    .returning({ id: quickNoteTable.id });
  return { deleted: deleted.length };
}
