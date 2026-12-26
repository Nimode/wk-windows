import { keepPreviousData, useQuery } from "@tanstack/react-query";
import listVaultEntries from "@/fetchers/vault/list-vault-entries";
import type { VaultEntryFilters } from "@/types/vault";
import { vaultQueryKeys } from "./vault-query-keys";

function useVaultEntries(
  workspaceId: string | undefined,
  filters: VaultEntryFilters = {},
  enabled = true,
) {
  return useQuery({
    queryKey: vaultQueryKeys.entryList(workspaceId ?? "", filters),
    queryFn: () => listVaultEntries(workspaceId ?? "", filters),
    enabled: enabled && Boolean(workspaceId),
    placeholderData: keepPreviousData,
  });
}

export default useVaultEntries;
