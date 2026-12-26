import db from "../../database";
import { vaultEntryTable } from "../../database/schema";
import { normalizeTags } from "../normalize-tags";
import type { UpdateVaultEntryInput } from "../schema";
import { serializeVaultEntry } from "../serialize-vault-entry";
import { assertReadableProject } from "./assert-readable-project";
import { ownedEntryCondition, vaultEntryNotFound } from "./get-vault-entry";

export async function updateVaultEntry(
  userId: string,
  workspaceId: string,
  entryId: string,
  { tags, ...input }: UpdateVaultEntryInput,
) {
  if (input.projectId) {
    await assertReadableProject(userId, workspaceId, input.projectId);
  }
  const [updated] = await db
    .update(vaultEntryTable)
    .set({
      ...input,
      ...(tags === undefined ? {} : { tags: normalizeTags(tags) }),
      updatedAt: new Date(),
    })
    .where(ownedEntryCondition(userId, workspaceId, entryId))
    .returning();
  if (!updated) throw vaultEntryNotFound();
  return serializeVaultEntry(updated);
}
