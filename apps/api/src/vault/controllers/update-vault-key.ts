import { eq } from "drizzle-orm";
import db from "../../database";
import { vaultUserKeyTable } from "../../database/schema";
import { ApiError } from "../../errors/api-error";
import type { UpdateVaultKeyInput } from "../schema";
import { vaultKeyColumns } from "./get-vault-key";

/**
 * Replaces re-wrapped key material in one statement, so a password change or
 * recovery reset never leaves half of the old material behind.
 */
export async function updateVaultKey(
  userId: string,
  input: UpdateVaultKeyInput,
) {
  const changes: Partial<typeof vaultUserKeyTable.$inferInsert> = {
    updatedAt: new Date(),
  };
  for (const field of [
    "iterations",
    "salt",
    "wrappedKeyPassword",
    "wrappedKeyRecovery",
    "keyCheck",
  ] as const) {
    if (input[field] !== undefined) {
      Object.assign(changes, { [field]: input[field] });
    }
  }

  const [updated] = await db
    .update(vaultUserKeyTable)
    .set(changes)
    .where(eq(vaultUserKeyTable.userId, userId))
    .returning(vaultKeyColumns);
  if (!updated) {
    throw new ApiError(404, {
      message: "The vault is not set up",
      code: "VAULT_NOT_CONFIGURED",
    });
  }
  return { configured: true, key: updated };
}
