export const MASTER_PASSWORD_MIN_LENGTH = 8;

export type MasterPasswordProblem = "tooShort" | "mismatch";

/** Why a new master password cannot be used yet, or null when it can. */
export function masterPasswordProblem(
  password: string,
  confirmation: string,
): MasterPasswordProblem | null {
  if (Array.from(password).length < MASTER_PASSWORD_MIN_LENGTH) {
    return "tooShort";
  }
  if (password !== confirmation) return "mismatch";
  return null;
}
