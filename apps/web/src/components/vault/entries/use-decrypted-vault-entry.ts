import { useEffect, useState } from "react";
import getVaultEntry from "@/fetchers/vault/get-vault-entry";
import type { VaultEntry } from "@/types/vault";
import { decryptSecret, type VaultSecret } from "../crypto/vault-secret";
import { requireVaultKey } from "../session/vault-session";

type DecryptedEntryState =
  | { status: "idle" | "loading" | "error" }
  | { status: "ready"; entry: VaultEntry; secret: VaultSecret };

/** Fetches and decrypts one entry into component state, never the cache. */
export function useDecryptedVaultEntry(id: string | undefined) {
  const [state, setState] = useState<DecryptedEntryState>({ status: "idle" });

  useEffect(() => {
    if (!id) {
      setState({ status: "idle" });
      return;
    }
    let cancelled = false;
    setState({ status: "loading" });
    void decryptVaultEntry(id)
      .then(({ entry, secret }) => {
        if (!cancelled) setState({ status: "ready", entry, secret });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  return state;
}

export async function decryptVaultEntry(id: string) {
  const entry = await getVaultEntry(id);
  const secret = await decryptSecret(requireVaultKey(), entry.secret);
  return { entry, secret };
}
