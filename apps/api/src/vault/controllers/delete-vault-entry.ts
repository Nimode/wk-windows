import db from "../../database";
import { vaultEntryTable } from "../../database/schema";
import { ownedEntryCondition, vaultEntryNotFound } from "./get-vault-entry";

export async function deleteVaultEntry(
  userId: string,
  workspaceId: string,
  entryId: string,
) {
  const deleted = await db
    .delete(vaultEntryTable)
    .where(ownedEntryCondition(userId, workspaceId, entryId))
    .returning({ id: vaultEntryTable.id });
  if (deleted.length === 0) throw vaultEntryNotFound();
  return { deleted: deleted.length };
}
