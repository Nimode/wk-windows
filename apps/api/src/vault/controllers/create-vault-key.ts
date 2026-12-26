import db from "../../database";
import { vaultUserKeyTable } from "../../database/schema";
import { ApiError } from "../../errors/api-error";
import type { CreateVaultKeyInput } from "../schema";
import { vaultKeyColumns } from "./get-vault-key";

/** Sets up the vault once; an existing vault is never overwritten here. */
export async function createVaultKey(
  userId: string,
  input: CreateVaultKeyInput,
) {
  const [created] = await db
    .insert(vaultUserKeyTable)
    .values({ userId, ...input })
    .onConflictDoNothing({ target: vaultUserKeyTable.userId })
    .returning(vaultKeyColumns);
  if (!created) {
    throw new ApiError(409, {
      message: "The vault is already set up",
      code: "VAULT_ALREADY_CONFIGURED",
    });
  }
  return { configured: true, key: created };
}
