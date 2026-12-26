export type PasswordStrength = 0 | 1 | 2 | 3 | 4;

const COMMON = new Set([
  "password",
  "123456",
  "12345678",
  "123456789",
  "qwerty",
  "111111",
  "abc123",
  "iloveyou",
  "admin",
  "welcome",
  "letmein",
  "000000",
  "woaini",
  "5201314",
]);

function poolSize(password: string) {
  let size = 0;
  if (/[a-z]/.test(password)) size += 26;
  if (/[A-Z]/.test(password)) size += 26;
  if (/[0-9]/.test(password)) size += 10;
  if (/[^a-zA-Z0-9]/.test(password)) size += 33;
  return size;
}

/**
 * A rough entropy estimate for the meter: length times bits per character,
 * discounted for repeats. It is guidance, not a guarantee.
 */
export function estimatePasswordBits(password: string): number {
  if (!password || COMMON.has(password.toLowerCase())) return 0;
  const chars = Array.from(password);
  const unique = new Set(chars).size;
  const effectiveLength = Math.min(chars.length, unique * 2);
  return effectiveLength * Math.log2(Math.max(poolSize(password), 1));
}

export function passwordStrength(password: string): PasswordStrength {
  const bits = estimatePasswordBits(password);
  if (bits < 28) return 0;
  if (bits < 40) return 1;
  if (bits < 60) return 2;
  if (bits < 80) return 3;
  return 4;
}
