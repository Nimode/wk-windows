export const VAULT_KDF = "pbkdf2-sha256";
export const VAULT_MIN_ITERATIONS = 100_000;
export const VAULT_MAX_ITERATIONS = 10_000_000;

export const VAULT_NAME_MAX_LENGTH = 200;
export const VAULT_CATEGORY_MAX_LENGTH = 40;
export const VAULT_USERNAME_MAX_LENGTH = 320;
export const VAULT_URL_MAX_LENGTH = 2048;
export const VAULT_TAG_MAX_LENGTH = 40;
export const VAULT_TAGS_MAX = 10;
/** Ciphertext of one entry's password, notes and history. */
export const VAULT_SECRET_MAX_LENGTH = 64 * 1024;
/** A wrapped 256-bit key or the key check value; far below this in practice. */
export const VAULT_WRAPPED_KEY_MAX_LENGTH = 512;
export const VAULT_SEARCH_MAX_LENGTH = 200;
export const VAULT_LIST_MAX = 1000;

export const VAULT_CATEGORIES = [
  "website",
  "email",
  "server",
  "database",
  "cloud",
  "payment",
  "software",
  "other",
] as const;
