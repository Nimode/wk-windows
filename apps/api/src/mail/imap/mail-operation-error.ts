import type { MailErrorCode } from "./describe-imap-error";

/**
 * A mail failure that is already classified and sanitized, so it can be
 * reported as is: describeImapError passes it through unchanged.
 */
export class MailOperationError extends Error {
  readonly mailCode: MailErrorCode;

  constructor(mailCode: MailErrorCode, message = "") {
    super(message);
    this.name = "MailOperationError";
    this.mailCode = mailCode;
  }
}
