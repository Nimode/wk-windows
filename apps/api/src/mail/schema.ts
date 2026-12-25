import { pagingNumber, z } from "../openapi";
import { MAIL_SYNC_INTERVALS } from "./limits";
import { MAIL_PROVIDERS } from "./providers";

const host = z
  .string()
  .trim()
  .min(1)
  .max(253)
  .regex(
    /^[A-Za-z0-9.-]+$|^[0-9A-Fa-f:]+$/,
    "Expected a host name or IP address",
  )
  .openapi({ description: "IMAP server host name, e.g. imap.qq.com." });

const port = z
  .number()
  .int()
  .min(1)
  .max(65535)
  .openapi({ description: "IMAP port, usually 993 with TLS." });

const secure = z.boolean().openapi({
  description:
    "Connect with TLS from the start. When false, STARTTLS is still used if the server offers it.",
});

const username = z.string().trim().max(254).openapi({
  description:
    "Login name for custom servers. Empty or omitted means the email address. Preset providers always log in with the email address and ignore this field.",
});

const syncIntervalMinutes = z.literal([...MAIL_SYNC_INTERVALS]).openapi({
  type: "integer",
  enum: [...MAIL_SYNC_INTERVALS],
  description: "Minutes between background syncs.",
});

export const mailProviderSchema = z.enum(MAIL_PROVIDERS).openapi({
  description:
    "Which preset the account was set up from. The server settings are stored as given.",
});

export const createMailAccountBody = z.object({
  label: z.string().trim().min(1).max(100),
  email: z.email().max(254),
  provider: mailProviderSchema,
  host,
  port,
  secure,
  username: username.optional(),
  password: z.string().min(1).max(512).openapi({
    description:
      "Password, authorization code or app password. Stored encrypted and never returned.",
  }),
  enabled: z.boolean().default(true),
  syncIntervalMinutes: syncIntervalMinutes.default(5),
});

export const updateMailAccountBody = z.object({
  label: z.string().trim().min(1).max(100).optional(),
  email: z.email().max(254).optional(),
  provider: mailProviderSchema.optional(),
  host: host.optional(),
  port: port.optional(),
  secure: secure.optional(),
  username: username.optional(),
  password: z.string().max(512).optional().openapi({
    description: "New password. Empty or omitted keeps the stored one.",
  }),
  enabled: z.boolean().optional(),
  syncIntervalMinutes: syncIntervalMinutes.optional(),
});

export const testMailConnectionBody = z.object({
  accountId: z.string().min(1).optional().openapi({
    description:
      "An existing account whose stored password is used when `password` is empty.",
  }),
  email: z.email().max(254),
  provider: mailProviderSchema.default("custom").openapi({
    description:
      "Preset the settings come from; decides the login name and how the password is cleaned up.",
  }),
  host,
  port,
  secure,
  username: username.optional(),
  password: z.string().max(512).optional(),
});

export const mailAccountParam = z.object({ id: z.string().min(1) });

export const mailMessageParam = z.object({ id: z.string().min(1) });

export const mailAttachmentParam = z.object({
  id: z.string().min(1),
  attachmentId: z.string().min(1),
});

export const syncMailBody = z.object({
  accountId: z.string().min(1).optional().openapi({
    description: "Sync only this account. Omit to sync every enabled account.",
  }),
});

export const listMailMessagesQuery = z.object({
  accountId: z.string().min(1).optional().openapi({
    description: "Only messages of this account.",
  }),
  unread: z.enum(["true", "false"]).optional().openapi({
    description: "`true` lists unread messages only.",
  }),
  q: z.string().trim().max(200).optional().openapi({
    description:
      "Case-insensitive search over subject, sender name, sender address and preview text.",
  }),
  limit: pagingNumber(1, 100, 50),
  offset: pagingNumber(0, 100_000, 0),
});

export const setMailReadBody = z.object({ isRead: z.boolean() });
