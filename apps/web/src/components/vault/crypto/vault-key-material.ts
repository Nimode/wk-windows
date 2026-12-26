import { base64ToBytes, bytesToBase64 } from "./base64";
import {
  decryptBytes,
  decryptText,
  encryptBytes,
  encryptText,
  VaultDecryptError,
} from "./vault-cipher";
import {
  deriveWrappingKey,
  VAULT_DEFAULT_ITERATIONS,
  VAULT_KDF,
  VAULT_SALT_BYTES,
} from "./vault-kdf";
import { generateRecoveryCode, normalizeRecoveryCode } from "./recovery-code";

/** What the server stores: everything here is salt or ciphertext. */
export type VaultKeyMaterial = {
  kdf: string;
  iterations: number;
  salt: string;
  wrappedKeyPassword: string;
  wrappedKeyRecovery: string;
  keyCheck: string;
};

export type VaultUnlockSecret =
  | { kind: "password"; value: string }
  | { kind: "recovery"; value: string };

const KEY_CHECK_PLAINTEXT = "kaneo-vault-key-check-v1";
const VAULT_KEY_BYTES = 32;

/** The master password or recovery code does not open this vault. */
export class WrongVaultSecretError extends Error {
  constructor() {
    super("Wrong master password or recovery code");
    this.name = "WrongVaultSecretError";
  }
}

function importVaultKey(raw: Uint8Array<ArrayBuffer>) {
  // Not extractable: once unlocked, the key cannot be read back out.
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
}

type KdfParams = Pick<VaultKeyMaterial, "salt" | "iterations">;

function wrappingKeyFor(params: KdfParams, secret: VaultUnlockSecret) {
  const value =
    secret.kind === "recovery"
      ? normalizeRecoveryCode(secret.value)
      : secret.value;
  return deriveWrappingKey(
    value,
    base64ToBytes(params.salt),
    params.iterations,
  );
}

/** Unwraps the raw vault key. The caller must zero it after use. */
async function unwrapRawKey(
  material: VaultKeyMaterial,
  secret: VaultUnlockSecret,
): Promise<Uint8Array<ArrayBuffer>> {
  if (material.kdf !== VAULT_KDF) throw new WrongVaultSecretError();
  const wrappingKey = await wrappingKeyFor(material, secret);
  const wrapped =
    secret.kind === "password"
      ? material.wrappedKeyPassword
      : material.wrappedKeyRecovery;
  let raw: Uint8Array<ArrayBuffer>;
  try {
    raw = await decryptBytes(wrappingKey, wrapped);
  } catch (error) {
    if (error instanceof VaultDecryptError) throw new WrongVaultSecretError();
    throw error;
  }
  try {
    const key = await importVaultKey(raw);
    const check = await decryptText(key, material.keyCheck);
    if (check !== KEY_CHECK_PLAINTEXT) throw new WrongVaultSecretError();
  } catch {
    raw.fill(0);
    throw new WrongVaultSecretError();
  }
  return raw;
}

async function wrapRawKey(
  params: KdfParams,
  secret: VaultUnlockSecret,
  raw: Uint8Array<ArrayBuffer>,
) {
  const wrappingKey = await wrappingKeyFor(params, secret);
  return encryptBytes(wrappingKey, raw);
}

/** New vault: random key, salt and recovery code, all made on this device. */
export async function createVaultKeyMaterial(
  masterPassword: string,
  iterations = VAULT_DEFAULT_ITERATIONS,
) {
  const raw = crypto.getRandomValues(new Uint8Array(VAULT_KEY_BYTES));
  const salt = bytesToBase64(
    crypto.getRandomValues(new Uint8Array(VAULT_SALT_BYTES)),
  );
  const recoveryCode = generateRecoveryCode();
  try {
    const params = { salt, iterations };
    const [wrappedKeyPassword, wrappedKeyRecovery] = await Promise.all([
      wrapRawKey(params, { kind: "password", value: masterPassword }, raw),
      wrapRawKey(params, { kind: "recovery", value: recoveryCode }, raw),
    ]);
    const vaultKey = await importVaultKey(raw);
    const keyCheck = await encryptText(vaultKey, KEY_CHECK_PLAINTEXT);
    const material = {
      kdf: VAULT_KDF,
      iterations,
      salt,
      wrappedKeyPassword,
      wrappedKeyRecovery,
      keyCheck,
    } satisfies VaultKeyMaterial;
    return { material, recoveryCode, vaultKey };
  } finally {
    raw.fill(0);
  }
}

/** Opens the vault, or throws `WrongVaultSecretError`. */
export async function unlockVaultKey(
  material: VaultKeyMaterial,
  secret: VaultUnlockSecret,
): Promise<CryptoKey> {
  const raw = await unwrapRawKey(material, secret);
  try {
    return await importVaultKey(raw);
  } finally {
    raw.fill(0);
  }
}

/**
 * Re-wraps the same vault key for a new master password, proven by the
 * current password or the recovery code. Entries are not re-encrypted.
 */
export async function rewrapForNewPassword(
  material: VaultKeyMaterial,
  proof: VaultUnlockSecret,
  newPassword: string,
) {
  const raw = await unwrapRawKey(material, proof);
  try {
    const wrappedKeyPassword = await wrapRawKey(
      material,
      { kind: "password", value: newPassword },
      raw,
    );
    return { wrappedKeyPassword, vaultKey: await importVaultKey(raw) };
  } finally {
    raw.fill(0);
  }
}

/** A new recovery code; the old one stops working once this is saved. */
export async function rewrapForNewRecoveryCode(
  material: VaultKeyMaterial,
  masterPassword: string,
) {
  const raw = await unwrapRawKey(material, {
    kind: "password",
    value: masterPassword,
  });
  try {
    const recoveryCode = generateRecoveryCode();
    const wrappedKeyRecovery = await wrapRawKey(
      material,
      { kind: "recovery", value: recoveryCode },
      raw,
    );
    return { wrappedKeyRecovery, recoveryCode };
  } finally {
    raw.fill(0);
  }
}
