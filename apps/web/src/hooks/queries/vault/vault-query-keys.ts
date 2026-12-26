import type { VaultEntryFilters } from "@/types/vault";

export const vaultQueryKeys = {
  all: ["vault"] as const,
  key: ["vault", "key"] as const,
  entries: ["vault", "entries"] as const,
  entryList: (workspaceId: string, filters: VaultEntryFilters = {}) =>
    ["vault", "entries", workspaceId, filters] as const,
};
