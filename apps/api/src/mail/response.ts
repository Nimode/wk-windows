import { nullableResponseTimestamp, responseTimestamp, z } from "../openapi";
import { MAIL_ERROR_CODES } from "./imap/describe-imap-error";
import { MAIL_FOLDER_ROLES } from "./folders";
import { mailProviderSchema } from "./schema";

export const mailErrorCodeSchema = z.enum(MAIL_ERROR_CODES).openapi({
  description:
    "Stable failure reason for the client to translate: auth_failed, unsafe_login (the server wants the client identified or the login confirmed), timeout, host_not_found, connection_failed, tls_error, blocked_host (private address on a shared server), mailbox_unavailable, message_unavailable, credentials_unreadable, mailbox_changed (the mailbox was reset on the server; sync first), trash_unavailable (the account has no Trash folder), command_failed (the server refused the change) or unknown.",
});

const mailFolderSchema = z.enum(MAIL_FOLDER_ROLES).openapi({
  description: "The mailbox the message is in: INBOX or the account's Trash.",
});

export const mailAccountSchema = z
  .object({
    id: z.string(),
    label: z.string(),
    email: z.string(),
    provider: mailProviderSchema,
    host: z.string(),
    port: z.number().int(),
    secure: z.boolean(),
    username: z.string(),
    hasPassword: z.boolean().openapi({
      description:
        "Whether a password is stored. The password is never returned.",
    }),
    enabled: z.boolean().openapi({
      description: "Paused accounts are not synced in the background.",
    }),
    syncIntervalMinutes: z.number().int(),
    syncing: z.boolean().openapi({
      description:
        "A sync of this account is running on this server right now.",
    }),
    lastSyncAt: nullableResponseTimestamp,
    lastSyncStatus: z.enum(["ok", "error"]).nullable(),
    lastSyncErrorCode: mailErrorCodeSchema.nullable(),
    lastSyncError: z.string().nullable().openapi({
      description: "Short server message from the last failed sync, if any.",
    }),
    createdAt: responseTimestamp,
    updatedAt: responseTimestamp,
  })
  .openapi("MailAccount");

export const mailAccountListItemSchema = mailAccountSchema
  .extend({
    inboxUnread: z.number().int().openapi({
      description:
        "Unread INBOX messages of this account; trash is not counted.",
    }),
  })
  .openapi("MailAccountListItem");

export const mailAccountListSchema = z
  .array(mailAccountListItemSchema)
  .openapi({
    description: "The user's accounts in their chosen order.",
  });

export const mailConnectionTestSchema = z
  .object({
    ok: z.boolean(),
    errorCode: mailErrorCodeSchema.nullable(),
    message: z.string().nullable().openapi({
      description: "Short server message when the test failed.",
    }),
  })
  .openapi("MailConnectionTest");

export const mailSyncResultSchema = z
  .object({ accounts: mailAccountListSchema })
  .openapi("MailSyncResult");

const mailAddressSchema = z
  .object({ name: z.string().nullable(), address: z.string().nullable() })
  .openapi("MailAddress");

export const mailMessageSummarySchema = z
  .object({
    id: z.string(),
    accountId: z.string(),
    folder: mailFolderSchema,
    subject: z.string().nullable(),
    fromName: z.string().nullable(),
    fromAddress: z.string().nullable(),
    sentAt: responseTimestamp,
    snippet: z.string().openapi({
      description: "Up to 200 characters of the plain-text body.",
    }),
    hasAttachments: z.boolean(),
    isRead: z.boolean().openapi({
      description: "Mirrors the server's \\Seen flag.",
    }),
    isFlagged: z.boolean().openapi({
      description: "Starred; mirrors the server's \\Flagged flag.",
    }),
  })
  .openapi("MailMessageSummary");

export const mailMessagePageSchema = z
  .object({
    items: z.array(mailMessageSummarySchema),
    nextOffset: z.number().int().nullable().openapi({
      description: "Offset of the next page, or null on the last page.",
    }),
  })
  .openapi("MailMessagePage");

export const mailAttachmentSchema = z
  .object({
    id: z.string(),
    filename: z.string(),
    contentType: z.string(),
    size: z.number().int().openapi({
      description: "Size reported by the server, in encoded bytes.",
    }),
  })
  .openapi("MailAttachment");

export const mailMessageSchema = mailMessageSummarySchema
  .extend({
    toAddresses: z.array(mailAddressSchema),
    ccAddresses: z.array(mailAddressSchema),
    html: z.string().nullable().openapi({
      description:
        "Sanitized HTML body: no scripts, handlers, forms, frames or unsafe URLs. Render it sandboxed.",
    }),
    text: z.string().nullable(),
    htmlTruncated: z.boolean(),
    textTruncated: z.boolean(),
    oversized: z.boolean().openapi({
      description:
        "The message was too large to download; only its envelope is stored.",
    }),
    attachments: z.array(mailAttachmentSchema),
    allowRemoteImages: z.boolean().openapi({
      description:
        "Remote images may load for this message: the user loads them for all mail or trusts its sender.",
    }),
  })
  .openapi("MailMessage");

export const mailUnreadCountSchema = z
  .object({ count: z.number().int() })
  .openapi("MailUnreadCount");

export const mailOpenAttachmentSchema = z
  .object({
    ok: z.literal(true),
    revealed: z.boolean().openapi({
      description:
        "True when the file type could run code, so it was shown in its folder instead of opened.",
    }),
  })
  .openapi("MailOpenAttachmentResult");

export const mailDeleteResultSchema = z
  .object({ success: z.boolean() })
  .openapi("MailDeleteResult");

export const mailActionResultSchema = z
  .object({
    outcomes: z
      .array(
        z.object({
          accountId: z.string(),
          folder: mailFolderSchema,
          ok: z.boolean(),
          count: z.number().int().openapi({
            description: "Messages of this account and mailbox in the request.",
          }),
          errorCode: mailErrorCodeSchema.nullable(),
          message: z.string().nullable().openapi({
            description: "Short server message when this part failed.",
          }),
        }),
      )
      .openapi({
        description:
          "One entry per account and mailbox. A failed part was rolled back in WK.",
      }),
    failedIds: z.array(z.string()).openapi({
      description: "Messages whose change was rolled back.",
    }),
    skipped: z.number().int().openapi({
      description:
        "Ids that were not found for this user or not valid for the action.",
    }),
  })
  .openapi("MailActionResult");

export const mailViewCountsSchema = z
  .object({
    inboxUnread: z.number().int(),
    starred: z.number().int(),
    trash: z.number().int(),
  })
  .openapi("MailViewCounts");

export const mailSettingsSchema = z
  .object({
    autoLoadRemoteImages: z.boolean(),
    syncReadOnOpen: z.boolean(),
  })
  .openapi("MailSettings");

export const mailTrustedSenderSchema = z
  .object({
    id: z.string(),
    address: z.string(),
    createdAt: responseTimestamp,
  })
  .openapi("MailTrustedSender");

export const mailTrustedSenderListSchema = z.array(mailTrustedSenderSchema);
