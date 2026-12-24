import type { z } from "../../openapi";
import { ApiError } from "../../errors/api-error";
import { withImapClient } from "../imap/create-imap-client";
import { describeImapError } from "../imap/describe-imap-error";
import { decryptMailPassword } from "../password-crypto";
import type { testMailConnectionBody } from "../schema";
import { findOwnedAccount } from "./find-owned-account";

/** Connects, logs in and logs out again. Nothing is read or changed. */
export async function testMailConnection(
  userId: string,
  body: z.infer<typeof testMailConnectionBody>,
) {
  if (!body.password && !body.accountId) {
    throw new ApiError(400, {
      message: "A password is required to test a new account",
      code: "MAIL_PASSWORD_REQUIRED",
    });
  }
  // Resolve ownership first so another user's id is a 404, not a test.
  const stored = body.password
    ? null
    : await findOwnedAccount(userId, body.accountId as string);
  let password = body.password ?? "";

  try {
    if (stored) password = decryptMailPassword(stored.password);
    await withImapClient(
      {
        host: body.host,
        port: body.port,
        secure: body.secure,
        username: body.username || body.email,
        password,
      },
      async () => {},
    );
    return { ok: true, errorCode: null, message: null };
  } catch (cause) {
    const error = describeImapError(cause, [password]);
    return { ok: false, errorCode: error.code, message: error.message || null };
  }
}
