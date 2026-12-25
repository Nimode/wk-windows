import type { mailAccountTable } from "../../database/schema";
import { resolveLoginUsername } from "../login-credentials";
import { decryptMailPassword } from "../password-crypto";
import { withImapClient } from "./create-imap-client";
import { describeImapError } from "./describe-imap-error";
import type { MailImapClient } from "./mail-imap-client";
import { MailOperationError } from "./mail-operation-error";

type AccountConnection = Pick<
  typeof mailAccountTable.$inferSelect,
  "host" | "port" | "secure" | "username" | "email" | "provider" | "password"
>;

/**
 * Logs in to a stored account and runs `work`. Any failure comes out as a
 * MailOperationError with a stable code and a message that never contains
 * the password.
 */
export async function withAccountClient<T>(
  account: AccountConnection,
  work: (client: MailImapClient) => Promise<T>,
): Promise<T> {
  let password = "";
  try {
    password = decryptMailPassword(account.password);
    return await withImapClient(
      {
        host: account.host,
        port: account.port,
        secure: account.secure,
        username: resolveLoginUsername(account),
        password,
      },
      work,
    );
  } catch (cause) {
    const error = describeImapError(cause, [password]);
    throw new MailOperationError(error.code, error.message);
  }
}
