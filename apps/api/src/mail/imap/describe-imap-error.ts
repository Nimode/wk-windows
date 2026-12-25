import { ApiError } from "../../errors/api-error";
import { MailOperationError } from "./mail-operation-error";

export const MAIL_ERROR_CODES = [
  "auth_failed",
  "unsafe_login",
  "timeout",
  "host_not_found",
  "connection_failed",
  "tls_error",
  "blocked_host",
  "mailbox_unavailable",
  "message_unavailable",
  "credentials_unreadable",
  "mailbox_changed",
  "trash_unavailable",
  "command_failed",
  "unknown",
] as const;

export type MailErrorCode = (typeof MAIL_ERROR_CODES)[number];

export type MailErrorDescription = { code: MailErrorCode; message: string };

const MAX_MESSAGE_LENGTH = 200;

const TIMEOUT_CODES = new Set([
  "CONNECT_TIMEOUT",
  "GREETING_TIMEOUT",
  "UPGRADE_TIMEOUT",
  "ETIMEOUT",
  "ETIMEDOUT",
]);
const DNS_CODES = new Set(["ENOTFOUND", "EAI_AGAIN", "EAI_FAIL"]);
const CONNECTION_CODES = new Set([
  "ECONNREFUSED",
  "ECONNRESET",
  "EHOSTUNREACH",
  "ENETUNREACH",
  "EPIPE",
  "NoConnection",
  "EConnectionClosed",
  "ClosedAfterConnectText",
]);
const TLS_CODE =
  /^(ERR_SSL|ERR_TLS|CERT_|DEPTH_ZERO|SELF_SIGNED|UNABLE_TO_|EPROTO|ClosedAfterConnectTLS)/;

type ErrorFields = {
  code?: unknown;
  message?: unknown;
  responseText?: unknown;
  reason?: unknown;
  serverResponseCode?: unknown;
  authenticationFailed?: unknown;
  tlsFailed?: unknown;
  mailboxMissing?: unknown;
};

function asText(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function classify(fields: ErrorFields, text: string): MailErrorCode {
  const code = asText(fields.code);
  if (code === "BLOCKED_MAIL_HOST") return "blocked_host";
  if (/unsafe\s*login/i.test(text)) return "unsafe_login";
  if (
    fields.authenticationFailed === true ||
    asText(fields.serverResponseCode).toUpperCase() === "AUTHENTICATIONFAILED"
  ) {
    return "auth_failed";
  }
  if (fields.tlsFailed === true || TLS_CODE.test(code)) return "tls_error";
  if (TIMEOUT_CODES.has(code)) return "timeout";
  if (DNS_CODES.has(code)) return "host_not_found";
  if (CONNECTION_CODES.has(code)) return "connection_failed";
  if (fields.mailboxMissing === true) return "mailbox_unavailable";
  return "unknown";
}

/** Strips secrets and control characters and keeps the text short. */
export function sanitizeErrorText(text: string, secrets: string[]): string {
  let cleaned = text;
  for (const secret of secrets) {
    if (secret) cleaned = cleaned.split(secret).join("***");
  }
  cleaned = cleaned
    // oxlint-disable-next-line no-control-regex -- control characters are what this strips
    .replace(/[\x00-\x1F\x7F]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return Array.from(cleaned).slice(0, MAX_MESSAGE_LENGTH).join("");
}

/**
 * Turns an IMAP, socket or TLS failure into a stable code the client can
 * translate, plus a short server message that never contains the password.
 */
export function describeImapError(
  error: unknown,
  secrets: string[] = [],
): MailErrorDescription {
  if (error instanceof MailOperationError) {
    return {
      code: error.mailCode,
      message: sanitizeErrorText(error.message, secrets),
    };
  }
  if (
    error instanceof ApiError &&
    (error.code === "MAIL_PASSWORD_UNREADABLE" ||
      error.code === "MAIL_SECRET_KEY_MISSING")
  ) {
    return { code: "credentials_unreadable", message: error.message };
  }

  const fields: ErrorFields =
    error && typeof error === "object" ? (error as ErrorFields) : {};
  const text =
    asText(fields.responseText) ||
    asText(fields.reason) ||
    asText(fields.message) ||
    (typeof error === "string" ? error : "");

  return {
    code: classify(fields, text),
    message: sanitizeErrorText(text, secrets),
  };
}
