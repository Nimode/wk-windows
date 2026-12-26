import { z } from "../openapi";
import { isAllowedEntryUrl } from "./entry-url";
import {
  VAULT_CATEGORY_MAX_LENGTH,
  VAULT_KDF,
  VAULT_MAX_ITERATIONS,
  VAULT_MIN_ITERATIONS,
  VAULT_NAME_MAX_LENGTH,
  VAULT_SEARCH_MAX_LENGTH,
  VAULT_SECRET_MAX_LENGTH,
  VAULT_TAG_MAX_LENGTH,
  VAULT_TAGS_MAX,
  VAULT_URL_MAX_LENGTH,
  VAULT_USERNAME_MAX_LENGTH,
  VAULT_WRAPPED_KEY_MAX_LENGTH,
} from "./limits";

const id = z.string().min(1).max(64);
const BASE64 = "[A-Za-z0-9+/]+={0,2}";
// `v1.<base64 IV>.<base64 AES-GCM ciphertext>`, produced by the web client.
const CIPHERTEXT = new RegExp(`^v1\\.${BASE64}\\.${BASE64}$`);

const ciphertext = (max: number, description: string) =>
  z
    .string()
    .max(max)
    .regex(CIPHERTEXT, "Expected v1 ciphertext")
    .openapi({
      description: `${description} Encrypted on the client with AES-256-GCM as \`v1.<iv>.<ciphertext>\`; the server cannot read it.`,
    });

const wrappedKey = (description: string) =>
  ciphertext(VAULT_WRAPPED_KEY_MAX_LENGTH, description);

const salt = z
  .string()
  .regex(new RegExp(`^${BASE64}$`), "Expected base64")
  .min(16)
  .max(88)
  .openapi({ description: "Random PBKDF2 salt, base64." });

const iterations = z
  .number()
  .int()
  .min(VAULT_MIN_ITERATIONS)
  .max(VAULT_MAX_ITERATIONS)
  .openapi({ description: "PBKDF2-SHA-256 iteration count." });

export const createVaultKeyBody = z.object({
  kdf: z.literal(VAULT_KDF),
  iterations,
  salt,
  wrappedKeyPassword: wrappedKey(
    "The vault key wrapped with a key derived from the master password.",
  ),
  wrappedKeyRecovery: wrappedKey(
    "The vault key wrapped with a key derived from the recovery code.",
  ),
  keyCheck: wrappedKey(
    "A fixed value encrypted with the vault key, so the client can tell a wrong password.",
  ),
});

export const updateVaultKeyBody = z
  .object({
    iterations: iterations.optional(),
    salt: salt.optional(),
    wrappedKeyPassword: createVaultKeyBody.shape.wrappedKeyPassword.optional(),
    wrappedKeyRecovery: createVaultKeyBody.shape.wrappedKeyRecovery.optional(),
    keyCheck: createVaultKeyBody.shape.keyCheck.optional(),
  })
  .refine(
    (body) => body.wrappedKeyPassword || body.wrappedKeyRecovery,
    "Provide a new wrapped key",
  )
  // Both wrapped keys are derived with the salt and iteration count, so
  // changing either one must replace both keys together.
  .refine(
    (body) =>
      (body.salt === undefined && body.iterations === undefined) ||
      (body.wrappedKeyPassword && body.wrappedKeyRecovery),
    "Changing the salt or iterations requires both wrapped keys",
  );

const name = z.string().trim().min(1).max(VAULT_NAME_MAX_LENGTH).openapi({
  description: "Display name, stored in plaintext.",
});

const category = z
  .string()
  .trim()
  .min(1)
  .max(VAULT_CATEGORY_MAX_LENGTH)
  .openapi({
    description:
      "One of website, email, server, database, cloud, payment, software, other, or a custom label. Plaintext.",
  });

const username = z.string().trim().max(VAULT_USERNAME_MAX_LENGTH).openapi({
  description: "Account name, stored in plaintext so it can be searched.",
});

const url = z
  .string()
  .trim()
  .max(VAULT_URL_MAX_LENGTH)
  .refine(isAllowedEntryUrl, "Only http and https URLs without credentials")
  .nullable()
  .openapi({ description: "Login address, http or https only. Plaintext." });

const tags = z
  .array(z.string().trim().min(1).max(VAULT_TAG_MAX_LENGTH))
  .max(VAULT_TAGS_MAX)
  .openapi({ description: "Plaintext tags." });

const projectId = id.nullable().openapi({
  description:
    "A project in the same workspace that the user can read, or null.",
});

const autoTypeSubmit = z.boolean().openapi({
  description: "Press Enter after auto-type fills the password.",
});

const secret = ciphertext(
  VAULT_SECRET_MAX_LENGTH,
  "Password, notes and password history.",
);

export const vaultEntryParam = z.object({ id });

export const listVaultEntriesQuery = z.object({
  workspaceId: id,
  category: category.optional(),
  tag: z.string().trim().min(1).max(VAULT_TAG_MAX_LENGTH).optional(),
  projectId: id.optional(),
  q: z.string().trim().max(VAULT_SEARCH_MAX_LENGTH).optional().openapi({
    description: "Matches name, username or URL, case-insensitively.",
  }),
});

export const createVaultEntryBody = z.object({
  workspaceId: id,
  name,
  category,
  username: username.default(""),
  url: url.default(null),
  tags: tags.default([]),
  projectId: projectId.default(null),
  autoTypeSubmit: autoTypeSubmit.default(false),
  secret,
});

export const updateVaultEntryBody = z
  .object({
    name: name.optional(),
    category: category.optional(),
    username: username.optional(),
    url: url.optional(),
    tags: tags.optional(),
    projectId: projectId.optional(),
    autoTypeSubmit: autoTypeSubmit.optional(),
    secret: secret.optional(),
  })
  .refine((body) => Object.keys(body).length > 0, {
    message: "Provide at least one field",
  });

export type CreateVaultKeyInput = z.infer<typeof createVaultKeyBody>;
export type UpdateVaultKeyInput = z.infer<typeof updateVaultKeyBody>;
export type ListVaultEntriesInput = z.infer<typeof listVaultEntriesQuery>;
export type CreateVaultEntryInput = z.infer<typeof createVaultEntryBody>;
export type UpdateVaultEntryInput = z.infer<typeof updateVaultEntryBody>;
