import { base64ToBytes, bytesToBase64 } from "./base64";

const VERSION = "v1";
const IV_BYTES = 12;

/** Thrown when a value is not v1 ciphertext or fails AES-GCM authentication. */
export class VaultDecryptError extends Error {
  constructor() {
    super("The vault data could not be decrypted");
    this.name = "VaultDecryptError";
  }
}

/** AES-256-GCM with a fresh random IV, as `v1.<iv b64>.<ciphertext b64>`. */
export async function encryptBytes(
  key: CryptoKey,
  plaintext: Uint8Array<ArrayBuffer>,
): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    plaintext,
  );
  return `${VERSION}.${bytesToBase64(iv)}.${bytesToBase64(new Uint8Array(ciphertext))}`;
}

export async function decryptBytes(
  key: CryptoKey,
  payload: string,
): Promise<Uint8Array<ArrayBuffer>> {
  const [version, ivText, ciphertextText, extra] = payload.split(".");
  if (
    version !== VERSION ||
    !ivText ||
    !ciphertextText ||
    extra !== undefined
  ) {
    throw new VaultDecryptError();
  }
  try {
    const iv = base64ToBytes(ivText);
    if (iv.length !== IV_BYTES) throw new VaultDecryptError();
    const plaintext = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv },
      key,
      base64ToBytes(ciphertextText),
    );
    return new Uint8Array(plaintext);
  } catch {
    throw new VaultDecryptError();
  }
}

export function encryptText(key: CryptoKey, text: string): Promise<string> {
  return encryptBytes(key, new TextEncoder().encode(text));
}

export async function decryptText(
  key: CryptoKey,
  payload: string,
): Promise<string> {
  return new TextDecoder().decode(await decryptBytes(key, payload));
}
