import { useMutation, useQueryClient } from "@tanstack/react-query";
import deleteVaultEntry from "@/fetchers/vault/delete-vault-entry";
import { vaultQueryKeys } from "@/hooks/queries/vault/vault-query-keys";

function useDeleteVaultEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteVaultEntry(id),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: vaultQueryKeys.entries }),
  });
}

export default useDeleteVaultEntry;
