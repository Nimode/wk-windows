import { and, sql } from "drizzle-orm";
import { projectTable, workspaceUserTable } from "../database/schema";
import { projectAccessCondition } from "../project-access/project-access-condition";

/**
 * The user may read tasks in this project: they belong to its workspace and
 * any project restriction on their membership lets them see it.
 */
export function readableProjectCondition(userId: string) {
  return and(
    sql`EXISTS (
      SELECT 1 FROM ${workspaceUserTable}
      WHERE ${workspaceUserTable.workspaceId} = ${projectTable.workspaceId}
        AND ${workspaceUserTable.userId} = ${userId}
    )`,
    projectAccessCondition(userId, projectTable.id),
  );
}
