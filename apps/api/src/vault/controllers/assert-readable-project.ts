import { and, eq } from "drizzle-orm";
import db from "../../database";
import { projectTable } from "../../database/schema";
import { ApiError } from "../../errors/api-error";
import { readableProjectCondition } from "../../quick-note/readable-project-condition";

/** An entry may only point at a project of its workspace the user can read. */
export async function assertReadableProject(
  userId: string,
  workspaceId: string,
  projectId: string,
) {
  const [project] = await db
    .select({ id: projectTable.id })
    .from(projectTable)
    .where(
      and(
        eq(projectTable.id, projectId),
        eq(projectTable.workspaceId, workspaceId),
        readableProjectCondition(userId),
      ),
    )
    .limit(1);
  if (!project) {
    throw new ApiError(400, {
      message: "The project is not in this workspace or you cannot read it",
      code: "VAULT_PROJECT_UNAVAILABLE",
    });
  }
}
