import { and, eq } from "drizzle-orm";
import db from "../../database";
import {
  mailMessageTable,
  projectTable,
  quickNoteTable,
  taskTable,
} from "../../database/schema";
import { readableProjectCondition } from "../readable-project-condition";

/**
 * Notes with their linked mail and task. The joins only reveal a mail of the
 * same user and a task they can still read; callers add the owner filter.
 */
export function selectQuickNotes(userId: string) {
  return db
    .select({
      note: quickNoteTable,
      mailId: mailMessageTable.id,
      mailAccountId: mailMessageTable.accountId,
      mailSubject: mailMessageTable.subject,
      mailFromName: mailMessageTable.fromName,
      mailFromAddress: mailMessageTable.fromAddress,
      taskId: taskTable.id,
      taskTitle: taskTable.title,
      projectId: projectTable.id,
      workspaceId: projectTable.workspaceId,
    })
    .from(quickNoteTable)
    .leftJoin(
      mailMessageTable,
      and(
        eq(mailMessageTable.id, quickNoteTable.sourceMailMessageId),
        eq(mailMessageTable.userId, userId),
      ),
    )
    .leftJoin(taskTable, eq(taskTable.id, quickNoteTable.convertedTaskId))
    .leftJoin(
      projectTable,
      and(
        eq(projectTable.id, taskTable.projectId),
        readableProjectCondition(userId),
      ),
    )
    .$dynamic();
}
