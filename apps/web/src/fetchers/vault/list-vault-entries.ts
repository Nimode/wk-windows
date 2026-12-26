import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";
import type { VaultEntryFilters } from "@/types/vault";

async function listVaultEntries(
  workspaceId: string,
  filters: VaultEntryFilters = {},
) {
  const query: Record<string, string> = { workspaceId };
  for (const [key, value] of Object.entries(filters)) {
    if (value) query[key] = value;
  }
  const response = await client.vault.entries.$get({
    query: query as { workspaceId: string } & VaultEntryFilters,
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default listVaultEntries;
