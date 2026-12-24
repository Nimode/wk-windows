import type { MailProvider } from "@/types/mail";

export type MailServerPreset = { host: string; port: number; secure: boolean };

/** What the "password" field holds for each provider. */
export type MailSecretKind = "password" | "authCode" | "appPassword";

type ProviderPreset = {
  server: MailServerPreset | null;
  secret: MailSecretKind;
};

export const MAIL_PROVIDER_ORDER: readonly MailProvider[] = [
  "qq",
  "163",
  "gmail",
  "icloud",
  "custom",
];

export const MAIL_PROVIDER_PRESETS: Record<MailProvider, ProviderPreset> = {
  qq: {
    server: { host: "imap.qq.com", port: 993, secure: true },
    secret: "authCode",
  },
  "163": {
    server: { host: "imap.163.com", port: 993, secure: true },
    secret: "authCode",
  },
  gmail: {
    server: { host: "imap.gmail.com", port: 993, secure: true },
    secret: "appPassword",
  },
  icloud: {
    server: { host: "imap.mail.me.com", port: 993, secure: true },
    secret: "appPassword",
  },
  custom: { server: null, secret: "password" },
};

export const CUSTOM_DEFAULT_PORTS = { secure: 993, plain: 143 } as const;

/** Guesses the preset from an address so most users never pick one. */
export function detectMailProvider(email: string): MailProvider | null {
  const domain = email.trim().toLowerCase().split("@")[1];
  if (!domain) return null;
  if (domain === "qq.com" || domain === "foxmail.com") return "qq";
  if (domain === "163.com") return "163";
  if (domain === "gmail.com" || domain === "googlemail.com") return "gmail";
  if (["icloud.com", "me.com", "mac.com"].includes(domain)) return "icloud";
  return null;
}
