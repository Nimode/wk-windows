import { useMutation, useQueryClient } from "@tanstack/react-query";
import createVaultEntry from "@/fetchers/vault/create-vault-entry";
import updateVaultEntry from "@/fetchers/vault/update-vault-entry";
import { vaultQueryKeys } from "@/hooks/queries/vault/vault-query-keys";
import type {
  CreateVaultEntryRequest,
  UpdateVaultEntryRequest,
} from "@/types/vault";

type SaveVaultEntry =
  | { id?: undefined; create: CreateVaultEntryRequest }
  | { id: string; update: UpdateVaultEntryRequest };

/** The payload is already encrypted by the caller. */
function useSaveVaultEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SaveVaultEntry) =>
      "update" in input
        ? updateVaultEntry(input.id, input.update)
        : createVaultEntry(input.create),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: vaultQueryKeys.entries }),
  });
}

export default useSaveVaultEntry;
