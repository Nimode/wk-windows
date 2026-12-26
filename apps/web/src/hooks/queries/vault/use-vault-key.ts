import { useQuery } from "@tanstack/react-query";
import getVaultKey from "@/fetchers/vault/get-vault-key";
import { vaultQueryKeys } from "./vault-query-keys";

/** The encrypted key material; it is useless without the master password. */
function useVaultKey() {
  return useQuery({
    queryKey: vaultQueryKeys.key,
    queryFn: getVaultKey,
    staleTime: 60_000,
  });
}

export default useVaultKey;
