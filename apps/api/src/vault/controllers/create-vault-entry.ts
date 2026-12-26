import db from "../../database";
import { vaultEntryTable } from "../../database/schema";
import { normalizeTags } from "../normalize-tags";
import type { CreateVaultEntryInput } from "../schema";
import { serializeVaultEntry } from "../serialize-vault-entry";
import { assertReadableProject } from "./assert-readable-project";

export async function createVaultEntry(
  userId: string,
  { workspaceId, tags, ...input }: CreateVaultEntryInput,
) {
  if (input.projectId) {
    await assertReadableProject(userId, workspaceId, input.projectId);
  }
  const [created] = await db
    .insert(vaultEntryTable)
    .values({
      ...input,
      workspaceId,
      createdBy: userId,
      tags: normalizeTags(tags),
    })
    .returning();
  if (!created) throw new Error("Vault entry insert returned no row");
  return serializeVaultEntry(created);
}
