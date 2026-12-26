export const VAULT_KDF = "pbkdf2-sha256" as const;
export const VAULT_DEFAULT_ITERATIONS = 600_000;
export const VAULT_SALT_BYTES = 16;

/**
 * PBKDF2-SHA-256 turns the master password or recovery code into a
 * non-extractable AES-256-GCM key that only wraps the vault key.
 */
export async function deriveWrappingKey(
  secret: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret.normalize("NFC")),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
