import { and, eq } from "drizzle-orm";
import type { Context, Next } from "hono";
import db from "../database";
import { vaultEntryTable } from "../database/schema";
import { validateWorkspaceAccess } from "../utils/validate-workspace-access";
import { vaultEntryNotFound } from "./controllers/get-vault-entry";

/**
 * Resolves the workspace of one of the caller's own entries from the raw
 * `{id}` path param (it runs before validators) and checks membership.
 * Another user's entry is reported as not found.
 */
export async function vaultEntryAccess(c: Context, next: Next) {
  const userId = c.get("userId") as string | undefined;
  const entryId = c.req.param("id");
  if (!userId || !entryId) throw vaultEntryNotFound();

  const [entry] = await db
    .select({ workspaceId: vaultEntryTable.workspaceId })
    .from(vaultEntryTable)
    .where(
      and(
        eq(vaultEntryTable.id, entryId),
        eq(vaultEntryTable.createdBy, userId),
      ),
    )
    .limit(1);
  if (!entry) throw vaultEntryNotFound();

  await validateWorkspaceAccess(userId, entry.workspaceId, undefined, {
    notFoundMessage: "Vault entry not found",
  });
  c.set("workspaceId", entry.workspaceId);
  return next();
}
