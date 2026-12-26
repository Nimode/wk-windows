import { eq } from "drizzle-orm";
import db from "../../database";
import { vaultUserKeyTable } from "../../database/schema";

export const vaultKeyColumns = {
  kdf: vaultUserKeyTable.kdf,
  iterations: vaultUserKeyTable.iterations,
  salt: vaultUserKeyTable.salt,
  wrappedKeyPassword: vaultUserKeyTable.wrappedKeyPassword,
  wrappedKeyRecovery: vaultUserKeyTable.wrappedKeyRecovery,
  keyCheck: vaultUserKeyTable.keyCheck,
  updatedAt: vaultUserKeyTable.updatedAt,
};

/** The user's encrypted key material, or `configured: false`. */
export async function getVaultKey(userId: string) {
  const [key] = await db
    .select(vaultKeyColumns)
    .from(vaultUserKeyTable)
    .where(eq(vaultUserKeyTable.userId, userId))
    .limit(1);
  return { configured: Boolean(key), key: key ?? null };
}
