import type {
  MailErrorCode,
  MailMessageAction,
  MailProvider,
} from "@/types/mail";

// Static keys so every string stays visible to the i18n tooling.
export const MAIL_ERROR_KEYS: Record<MailErrorCode, string> = {
  auth_failed: "mail:errors.auth_failed",
  unsafe_login: "mail:errors.unsafe_login",
  timeout: "mail:errors.timeout",
  host_not_found: "mail:errors.host_not_found",
  connection_failed: "mail:errors.connection_failed",
  tls_error: "mail:errors.tls_error",
  blocked_host: "mail:errors.blocked_host",
  mailbox_unavailable: "mail:errors.mailbox_unavailable",
  message_unavailable: "mail:errors.message_unavailable",
  credentials_unreadable: "mail:errors.credentials_unreadable",
  mailbox_changed: "mail:errors.mailbox_changed",
  trash_unavailable: "mail:errors.trash_unavailable",
  command_failed: "mail:errors.command_failed",
  unknown: "mail:errors.unknown",
};

export const MAIL_ACTION_DONE_KEYS: Record<MailMessageAction, string> = {
  markRead: "mail:actions.done.markRead",
  markUnread: "mail:actions.done.markUnread",
  star: "mail:actions.done.star",
  unstar: "mail:actions.done.unstar",
  delete: "mail:actions.done.delete",
  restore: "mail:actions.done.restore",
  deleteForever: "mail:actions.done.deleteForever",
};

export const MAIL_PROVIDER_LABEL_KEYS: Record<MailProvider, string> = {
  qq: "mail:accounts.providers.qq",
  "163": "mail:accounts.providers.163",
  gmail: "mail:accounts.providers.gmail",
  icloud: "mail:accounts.providers.icloud",
  custom: "mail:accounts.providers.custom",
};

export const MAIL_PROVIDER_HINT_KEYS: Record<MailProvider, string> = {
  qq: "mail:accounts.providerHints.qq",
  "163": "mail:accounts.providerHints.163",
  gmail: "mail:accounts.providerHints.gmail",
  icloud: "mail:accounts.providerHints.icloud",
  custom: "mail:accounts.providerHints.custom",
};

export function mailErrorKey(code: MailErrorCode | null | undefined): string {
  return MAIL_ERROR_KEYS[code ?? "unknown"] ?? MAIL_ERROR_KEYS.unknown;
}
