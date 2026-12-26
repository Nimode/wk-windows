export const PASSWORD_LENGTH_MIN = 8;
export const PASSWORD_LENGTH_MAX = 64;
export const PASSWORD_LENGTH_DEFAULT = 20;

export const PASSWORD_CHARSETS = {
  upper: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  lower: "abcdefghijklmnopqrstuvwxyz",
  digits: "0123456789",
  symbols: "!@#$%^&*()-_=+[]{};:,.?/~",
} as const;

export type PasswordCharset = keyof typeof PASSWORD_CHARSETS;

export type PasswordOptions = { length: number } & Record<
  PasswordCharset,
  boolean
>;

export const defaultPasswordOptions: PasswordOptions = {
  length: PASSWORD_LENGTH_DEFAULT,
  upper: true,
  lower: true,
  digits: true,
  symbols: true,
};

type RandomUint32 = () => number;

const cryptoUint32: RandomUint32 = () =>
  crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;

/** Uniform integer in [0, n) by rejection sampling, so no index is favoured. */
export function randomIndex(n: number, random: RandomUint32 = cryptoUint32) {
  const range = 2 ** 32;
  const limit = range - (range % n);
  for (;;) {
    const value = random();
    if (value < limit) return value % n;
  }
}

/**
 * At least one character from every chosen set, the rest from all of them,
 * then shuffled (Fisher-Yates) so the guaranteed ones sit anywhere.
 */
export function generatePassword(
  options: PasswordOptions,
  random: RandomUint32 = cryptoUint32,
): string {
  const sets = (Object.keys(PASSWORD_CHARSETS) as PasswordCharset[])
    .filter((name) => options[name])
    .map((name) => PASSWORD_CHARSETS[name]);
  if (sets.length === 0) throw new Error("Choose at least one character set");
  const length = Math.min(
    PASSWORD_LENGTH_MAX,
    Math.max(PASSWORD_LENGTH_MIN, Math.round(options.length)),
  );

  const pool = sets.join("");
  const chars = sets.map((set) => set[randomIndex(set.length, random)] ?? "");
  while (chars.length < length) {
    chars.push(pool[randomIndex(pool.length, random)] ?? "");
  }
  for (let index = chars.length - 1; index > 0; index -= 1) {
    const other = randomIndex(index + 1, random);
    [chars[index], chars[other]] = [chars[other] ?? "", chars[index] ?? ""];
  }
  return chars.join("");
}
