import { and, desc, eq } from "drizzle-orm";
import { quickNoteTable } from "../../database/schema";
import type { ListQuickNotesInput } from "../schema";
import { serializeQuickNote } from "../serialize-quick-note";
import { selectQuickNotes } from "./select-quick-notes";

/** The user's open or done notes, newest first. */
export async function listQuickNotes(
  userId: string,
  { status, limit, offset }: ListQuickNotesInput,
) {
  const rows = await selectQuickNotes(userId)
    .where(
      and(
        eq(quickNoteTable.userId, userId),
        eq(quickNoteTable.isDone, status === "done"),
      ),
    )
    .orderBy(desc(quickNoteTable.createdAt), desc(quickNoteTable.id))
    .limit(limit + 1)
    .offset(offset);

  return {
    items: rows.slice(0, limit).map(serializeQuickNote),
    nextOffset: rows.length > limit ? offset + limit : null,
  };
}
