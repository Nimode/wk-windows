const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const LENGTH = 24;
const GROUP = 4;

/** 24 base32 characters (120 random bits), shown as `XXXX-XXXX-…`. */
export function generateRecoveryCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(LENGTH));
  // 256 is a multiple of 32, so the low five bits are uniform.
  const chars = Array.from(bytes, (byte) => ALPHABET[byte & 31]);
  bytes.fill(0);
  const groups: string[] = [];
  for (let index = 0; index < LENGTH; index += GROUP) {
    groups.push(chars.slice(index, index + GROUP).join(""));
  }
  return groups.join("-");
}

/** What the key is derived from: upper case, separators and spaces dropped. */
export function normalizeRecoveryCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z2-7]/g, "");
}

export function isRecoveryCodeComplete(input: string): boolean {
  return normalizeRecoveryCode(input).length === LENGTH;
}
