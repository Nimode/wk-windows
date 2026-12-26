import type { vaultEntryTable } from "../database/schema";
import type { VaultEntry, VaultEntrySummary } from "./response";

type VaultEntryRow = typeof vaultEntryTable.$inferSelect;

/** List shape: never carries the secret, and the owner stays on the server. */
export function serializeVaultEntrySummary(
  row: Omit<VaultEntryRow, "secret">,
): VaultEntrySummary {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    projectId: row.projectId,
    name: row.name,
    category: row.category,
    username: row.username,
    url: row.url,
    tags: row.tags,
    autoTypeSubmit: row.autoTypeSubmit,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function serializeVaultEntry(row: VaultEntryRow): VaultEntry {
  return { ...serializeVaultEntrySummary(row), secret: row.secret };
}
