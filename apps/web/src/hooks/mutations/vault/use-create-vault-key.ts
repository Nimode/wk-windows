import { useMutation, useQueryClient } from "@tanstack/react-query";
import createVaultKey from "@/fetchers/vault/create-vault-key";
import { vaultQueryKeys } from "@/hooks/queries/vault/vault-query-keys";
import type { CreateVaultKeyRequest } from "@/types/vault";

function useCreateVaultKey() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (json: CreateVaultKeyRequest) => createVaultKey(json),
    onSuccess: (state) => queryClient.setQueryData(vaultQueryKeys.key, state),
  });
}

export default useCreateVaultKey;
