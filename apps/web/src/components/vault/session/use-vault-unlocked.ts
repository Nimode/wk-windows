import { useSyncExternalStore } from "react";
import { isVaultUnlocked, subscribeVaultSession } from "./vault-session";

export function useVaultUnlocked(): boolean {
  return useSyncExternalStore(
    subscribeVaultSession,
    isVaultUnlocked,
    () => false,
  );
}
