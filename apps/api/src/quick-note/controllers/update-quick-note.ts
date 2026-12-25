import { and, eq } from "drizzle-orm";
import db from "../../database";
import { quickNoteTable } from "../../database/schema";
import { ApiError } from "../../errors/api-error";
import type { UpdateQuickNoteInput } from "../schema";
import { isTaskReadable } from "./find-readable-task";
import { getQuickNote, quickNoteNotFound } from "./get-quick-note";

export async function updateQuickNote(
  userId: string,
  noteId: string,
  { content, isDone, convertedTaskId }: UpdateQuickNoteInput,
) {
  const [existing] = await db
    .select({ isDone: quickNoteTable.isDone, doneAt: quickNoteTable.doneAt })
    .from(quickNoteTable)
    .where(
      and(eq(quickNoteTable.id, noteId), eq(quickNoteTable.userId, userId)),
    )
    .limit(1);
  if (!existing) throw quickNoteNotFound();

  if (convertedTaskId && !(await isTaskReadable(userId, convertedTaskId))) {
    throw new ApiError(400, {
      message: "The task does not exist or you cannot read it",
      code: "QUICK_NOTE_TASK_UNAVAILABLE",
    });
  }

  const changes: Partial<typeof quickNoteTable.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (content !== undefined) changes.content = content;
  if (convertedTaskId !== undefined) changes.convertedTaskId = convertedTaskId;
  if (isDone !== undefined) {
    changes.isDone = isDone;
    // Completing an already completed note keeps its original time.
    changes.doneAt = isDone ? (existing.doneAt ?? new Date()) : null;
  }

  await db
    .update(quickNoteTable)
    .set(changes)
    .where(
      and(eq(quickNoteTable.id, noteId), eq(quickNoteTable.userId, userId)),
    );
  return getQuickNote(userId, noteId);
}
