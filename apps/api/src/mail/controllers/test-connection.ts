import { and, eq } from "drizzle-orm";
import type { z } from "../../openapi";
import db from "../../database";
import { mailAccountTable } from "../../database/schema";
import { ApiError } from "../../errors/api-error";
import { withImapClient } from "../imap/create-imap-client";
import { describeImapError } from "../imap/describe-imap-error";
import {
  normalizeMailPassword,
  resolveLoginUsername,
} from "../login-credentials";
import { decryptMailPassword } from "../password-crypto";
import type { testMailConnectionBody } from "../schema";
import { findOwnedAccount } from "./find-owned-account";

/**
 * Connects, logs in and logs out again. Nothing is read from the mailbox.
 * A passing test of a saved account with its saved settings clears the
 * account's last error, which resumes automatic syncs after a rejected login.
 */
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
  let password = body.password
    ? normalizeMailPassword(body.provider, body.password)
    : "";

  try {
    if (stored) password = decryptMailPassword(stored.password);
    const username = resolveLoginUsername(body);
    await withImapClient(
      {
        host: body.host,
        port: body.port,
        secure: body.secure,
        username,
        password,
      },
      async () => {},
    );
    if (
      stored?.lastSyncStatus === "error" &&
      stored.host === body.host &&
      stored.port === body.port &&
      stored.secure === body.secure &&
      resolveLoginUsername(stored) === username
    ) {
      await db
        .update(mailAccountTable)
        .set({
          lastSyncStatus: null,
          lastSyncErrorCode: null,
          lastSyncError: null,
        })
        .where(
          and(
            eq(mailAccountTable.id, stored.id),
            eq(mailAccountTable.userId, userId),
          ),
        );
    }
    return { ok: true, errorCode: null, message: null };
  } catch (cause) {
    const error = describeImapError(cause, [password]);
    return { ok: false, errorCode: error.code, message: error.message || null };
  }
}
