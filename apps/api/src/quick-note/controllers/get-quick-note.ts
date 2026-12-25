import { and, eq } from "drizzle-orm";
import { quickNoteTable } from "../../database/schema";
import { ApiError } from "../../errors/api-error";
import { serializeQuickNote } from "../serialize-quick-note";
import { selectQuickNotes } from "./select-quick-notes";

export function quickNoteNotFound() {
  return new ApiError(404, {
    message: "Quick note not found",
    code: "QUICK_NOTE_NOT_FOUND",
  });
}

/** One of the user's notes; anyone else's is not found. */
export async function getQuickNote(userId: string, noteId: string) {
  const [row] = await selectQuickNotes(userId)
    .where(
      and(eq(quickNoteTable.id, noteId), eq(quickNoteTable.userId, userId)),
    )
    .limit(1);
  if (!row) throw quickNoteNotFound();
  return serializeQuickNote(row);
}
