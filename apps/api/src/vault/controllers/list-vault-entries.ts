import {
  and,
  arrayContains,
  eq,
  getTableColumns,
  ilike,
  or,
  sql,
} from "drizzle-orm";
import db from "../../database";
import { vaultEntryTable } from "../../database/schema";
import { escapeLikePattern } from "../../search/like-pattern";
import { VAULT_LIST_MAX } from "../limits";
import type { ListVaultEntriesInput } from "../schema";
import { serializeVaultEntrySummary } from "../serialize-vault-entry";

const { secret: _secret, ...summaryColumns } = getTableColumns(vaultEntryTable);

/** The caller's own entries in the workspace, by name. Secrets stay out. */
export async function listVaultEntries(
  userId: string,
  { workspaceId, category, tag, projectId, q }: ListVaultEntriesInput,
) {
  const pattern = q ? `%${escapeLikePattern(q)}%` : null;
  const rows = await db
    .select(summaryColumns)
    .from(vaultEntryTable)
    .where(
      and(
        eq(vaultEntryTable.createdBy, userId),
        eq(vaultEntryTable.workspaceId, workspaceId),
        category ? eq(vaultEntryTable.category, category) : undefined,
        tag ? arrayContains(vaultEntryTable.tags, [tag]) : undefined,
        projectId ? eq(vaultEntryTable.projectId, projectId) : undefined,
        pattern
          ? or(
              ilike(vaultEntryTable.name, pattern),
              ilike(vaultEntryTable.username, pattern),
              ilike(vaultEntryTable.url, pattern),
            )
          : undefined,
      ),
    )
    .orderBy(sql`lower(${vaultEntryTable.name})`, vaultEntryTable.id)
    .limit(VAULT_LIST_MAX);
  return { items: rows.map(serializeVaultEntrySummary) };
}
