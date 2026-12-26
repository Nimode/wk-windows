import { and, eq } from "drizzle-orm";
import db from "../../database";
import { vaultEntryTable } from "../../database/schema";
import { ApiError } from "../../errors/api-error";
import { serializeVaultEntry } from "../serialize-vault-entry";

export function vaultEntryNotFound() {
  return new ApiError(404, {
    message: "Vault entry not found",
    code: "VAULT_ENTRY_NOT_FOUND",
  });
}

/** Only the creator's entries exist for them; anyone else gets 404. */
export function ownedEntryCondition(
  userId: string,
  workspaceId: string,
  entryId: string,
) {
  return and(
    eq(vaultEntryTable.id, entryId),
    eq(vaultEntryTable.createdBy, userId),
    eq(vaultEntryTable.workspaceId, workspaceId),
  );
}

export async function getVaultEntry(
  userId: string,
  workspaceId: string,
  entryId: string,
) {
  const [row] = await db
    .select()
    .from(vaultEntryTable)
    .where(ownedEntryCondition(userId, workspaceId, entryId))
    .limit(1);
  if (!row) throw vaultEntryNotFound();
  return serializeVaultEntry(row);
}
