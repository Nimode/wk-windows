export const VAULT_CATEGORIES = [
  "website",
  "email",
  "server",
  "database",
  "cloud",
  "payment",
  "software",
  "other",
] as const;

export type VaultCategory = (typeof VAULT_CATEGORIES)[number];

export const CATEGORY_LABEL_KEYS = {
  website: "vault:categories.website",
  email: "vault:categories.email",
  server: "vault:categories.server",
  database: "vault:categories.database",
  cloud: "vault:categories.cloud",
  payment: "vault:categories.payment",
  software: "vault:categories.software",
  other: "vault:categories.other",
} as const satisfies Record<VaultCategory, string>;

export function isBuiltInCategory(value: string): value is VaultCategory {
  return (VAULT_CATEGORIES as readonly string[]).includes(value);
}

/** Built-in categories are translated; custom ones show as typed. */
export function categoryLabel(t: (key: string) => string, value: string) {
  return isBuiltInCategory(value) ? t(CATEGORY_LABEL_KEYS[value]) : value;
}
