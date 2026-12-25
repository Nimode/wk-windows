import { and, eq } from "drizzle-orm";
import db from "../../database";
import { quickNoteTable } from "../../database/schema";
import { quickNoteNotFound } from "./get-quick-note";

export async function deleteQuickNote(userId: string, noteId: string) {
  const deleted = await db
    .delete(quickNoteTable)
    .where(
      and(eq(quickNoteTable.id, noteId), eq(quickNoteTable.userId, userId)),
    )
    .returning({ id: quickNoteTable.id });
  if (deleted.length === 0) throw quickNoteNotFound();
  return { deleted: deleted.length };
}
