import { decryptText, encryptText } from "./vault-cipher";

export const PASSWORD_HISTORY_MAX = 5;

export type PasswordHistoryItem = { password: string; changedAt: string };

/** The encrypted part of an entry. */
export type VaultSecret = {
  password: string;
  notes: string;
  history: PasswordHistoryItem[];
};

export const emptyVaultSecret: VaultSecret = {
  password: "",
  notes: "",
  history: [],
};

/** A new password pushes the old one onto the history, keeping the last 5. */
export function applySecretChange(
  previous: VaultSecret,
  next: { password: string; notes: string },
  now: Date,
): VaultSecret {
  const changed =
    previous.password !== "" && previous.password !== next.password;
  const history = changed
    ? [
        { password: previous.password, changedAt: now.toISOString() },
        ...previous.history,
      ]
    : previous.history;
  return {
    password: next.password,
    notes: next.notes,
    history: history.slice(0, PASSWORD_HISTORY_MAX),
  };
}

function parseSecret(text: string): VaultSecret {
  const value = JSON.parse(text) as Partial<VaultSecret>;
  return {
    password: typeof value.password === "string" ? value.password : "",
    notes: typeof value.notes === "string" ? value.notes : "",
    history: Array.isArray(value.history)
      ? value.history
          .filter(
            (item): item is PasswordHistoryItem =>
              typeof item?.password === "string" &&
              typeof item?.changedAt === "string",
          )
          .slice(0, PASSWORD_HISTORY_MAX)
      : [],
  };
}

export function encryptSecret(key: CryptoKey, secret: VaultSecret) {
  return encryptText(key, JSON.stringify(secret));
}

export async function decryptSecret(
  key: CryptoKey,
  ciphertext: string,
): Promise<VaultSecret> {
  return parseSecret(await decryptText(key, ciphertext));
}
