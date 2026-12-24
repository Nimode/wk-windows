/** Server presets are applied by the client; the API only records the choice. */
export const MAIL_PROVIDERS = [
  "qq",
  "163",
  "gmail",
  "icloud",
  "custom",
] as const;

export type MailProvider = (typeof MAIL_PROVIDERS)[number];
