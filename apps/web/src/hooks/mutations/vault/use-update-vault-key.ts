import { useMutation, useQueryClient } from "@tanstack/react-query";
import updateVaultKey from "@/fetchers/vault/update-vault-key";
import { vaultQueryKeys } from "@/hooks/queries/vault/vault-query-keys";
import type { UpdateVaultKeyRequest } from "@/types/vault";

function useUpdateVaultKey() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (json: UpdateVaultKeyRequest) => updateVaultKey(json),
    onSuccess: (state) => queryClient.setQueryData(vaultQueryKeys.key, state),
  });
}

export default useUpdateVaultKey;
