import { responseTimestamp, z } from "../openapi";

export const vaultKeyMaterialSchema = z
  .object({
    kdf: z.string(),
    iterations: z.number().int(),
    salt: z.string(),
    wrappedKeyPassword: z.string(),
    wrappedKeyRecovery: z.string(),
    keyCheck: z.string(),
    updatedAt: responseTimestamp,
  })
  .openapi("VaultKeyMaterial", {
    description:
      "Key material encrypted on the client. The server never sees the master password, the recovery code or the vault key.",
  });

export const vaultKeyStateSchema = z
  .object({
    configured: z.boolean().openapi({
      description: "Whether the user has set up a vault.",
    }),
    key: vaultKeyMaterialSchema.nullable(),
  })
  .openapi("VaultKeyState");

export const vaultEntrySummarySchema = z
  .object({
    id: z.string(),
    workspaceId: z.string(),
    projectId: z.string().nullable(),
    name: z.string(),
    category: z.string(),
    username: z.string(),
    url: z.string().nullable(),
    tags: z.array(z.string()),
    autoTypeSubmit: z.boolean(),
    createdAt: responseTimestamp,
    updatedAt: responseTimestamp,
  })
  .openapi("VaultEntrySummary", {
    description: "An entry without its encrypted secret.",
  });

export const vaultEntrySchema = vaultEntrySummarySchema
  .extend({
    secret: z.string().openapi({
      description:
        "Ciphertext of the password, notes and history. Only the client can decrypt it.",
    }),
  })
  .openapi("VaultEntry");

export const vaultEntryListSchema = z
  .object({ items: z.array(vaultEntrySummarySchema) })
  .openapi("VaultEntryList");

export const vaultDeleteResultSchema = z
  .object({ deleted: z.number().int() })
  .openapi("VaultDeleteResult");

export type VaultEntrySummary = z.infer<typeof vaultEntrySummarySchema>;
export type VaultEntry = z.infer<typeof vaultEntrySchema>;
