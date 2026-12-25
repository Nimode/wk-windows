import { and, eq } from "drizzle-orm";
import db from "../../database";
import { projectTable, taskTable } from "../../database/schema";
import { readableProjectCondition } from "../readable-project-condition";

/** True when the task exists and the user may read it. */
export async function isTaskReadable(userId: string, taskId: string) {
  const [row] = await db
    .select({ id: taskTable.id })
    .from(taskTable)
    .innerJoin(projectTable, eq(projectTable.id, taskTable.projectId))
    .where(and(eq(taskTable.id, taskId), readableProjectCondition(userId)))
    .limit(1);
  return Boolean(row);
}
