import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { vaultQueryKeys } from "@/hooks/queries/vault/vault-query-keys";
import { useVaultUnlocked } from "./use-vault-unlocked";
import { watchVaultActivity } from "./vault-auto-lock";
import { lockVault, onVaultLock } from "./vault-session";

/**
 * Mounted once for signed-in pages: locks the vault after five idle minutes
 * or when the page is hidden, and drops cached vault lists on every lock.
 */
export function VaultLockWatcher() {
  const queryClient = useQueryClient();
  const unlocked = useVaultUnlocked();

  useEffect(
    () =>
      onVaultLock(() =>
        queryClient.removeQueries({ queryKey: vaultQueryKeys.entries }),
      ),
    [queryClient],
  );

  useEffect(() => {
    if (!unlocked) return;
    return watchVaultActivity({ onLock: lockVault });
  }, [unlocked]);

  // Leaving the signed-in area (sign out) also locks.
  useEffect(() => () => lockVault(), []);

  return null;
}
