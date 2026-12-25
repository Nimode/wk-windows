import type { QuickNote } from "./response";

type QuickNoteRecord = {
  note: {
    id: string;
    content: string;
    isDone: boolean;
    doneAt: Date | null;
    convertedTaskId: string | null;
    createdAt: Date;
    updatedAt: Date;
  };
  mailId: string | null;
  mailAccountId: string | null;
  mailSubject: string | null;
  mailFromName: string | null;
  mailFromAddress: string | null;
  taskId: string | null;
  taskTitle: string | null;
  projectId: string | null;
  workspaceId: string | null;
};

/** The API shape; the owner id stays on the server. */
export function serializeQuickNote(row: QuickNoteRecord): QuickNote {
  const { note } = row;
  return {
    id: note.id,
    content: note.content,
    isDone: note.isDone,
    doneAt: note.doneAt,
    convertedTaskId: note.convertedTaskId,
    convertedTask:
      row.taskId && row.projectId && row.workspaceId
        ? {
            id: row.taskId,
            title: row.taskTitle ?? "",
            projectId: row.projectId,
            workspaceId: row.workspaceId,
          }
        : null,
    sourceMail:
      row.mailId && row.mailAccountId
        ? {
            id: row.mailId,
            accountId: row.mailAccountId,
            subject: row.mailSubject,
            fromName: row.mailFromName,
            fromAddress: row.mailFromAddress,
          }
        : null,
    createdAt: note.createdAt,
    updatedAt: note.updatedAt,
  };
}
