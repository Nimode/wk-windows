import { and, eq } from "drizzle-orm";
import type { z } from "../../openapi";
import db from "../../database";
import { mailAccountTable } from "../../database/schema";
import {
  normalizeMailPassword,
  resolveLoginUsername,
} from "../login-credentials";
import { resetFolderStates } from "../folder-state";
import { encryptMailPassword } from "../password-crypto";
import type { updateMailAccountBody } from "../schema";
import { serializeMailAccount } from "../serialize-account";
import { findOwnedAccount } from "./find-owned-account";

type MailAccountPatch = Partial<typeof mailAccountTable.$inferInsert>;

export async function updateMailAccount(
  userId: string,
  accountId: string,
  body: z.infer<typeof updateMailAccountBody>,
) {
  const current = await findOwnedAccount(userId, accountId);
  const email = body.email ?? current.email;
  const provider = body.provider ?? current.provider;
  const patch: MailAccountPatch = {
    label: body.label,
    email: body.email,
    provider: body.provider,
    host: body.host,
    port: body.port,
    secure: body.secure,
    enabled: body.enabled,
    syncIntervalMinutes: body.syncIntervalMinutes,
  };
  const username = resolveLoginUsername({
    provider,
    email,
    username: body.username ?? current.username,
  });
  if (username !== current.username) patch.username = username;
  // An empty password keeps the stored one.
  const password = body.password
    ? normalizeMailPassword(provider, body.password)
    : "";
  if (password) patch.password = encryptMailPassword(password);

  // Another server or login is another mailbox: start over with its window.
  const mailboxChanged =
    (patch.host !== undefined && patch.host !== current.host) ||
    (patch.port !== undefined && patch.port !== current.port) ||
    patch.username !== undefined;
  // Any change that could fix a failing login clears the error, which also
  // lifts the pause on automatic syncs after a rejected login.
  const connectionChanged =
    mailboxChanged ||
    Boolean(patch.password) ||
    (patch.secure !== undefined && patch.secure !== current.secure) ||
    (patch.enabled === true && !current.enabled);
  if (connectionChanged) {
    patch.lastSyncStatus = null;
    patch.lastSyncErrorCode = null;
    patch.lastSyncError = null;
  }

  const hasChanges = Object.values(patch).some((value) => value !== undefined);
  if (!hasChanges) return serializeMailAccount(current);
  if (mailboxChanged) await resetFolderStates(accountId);

  const [updated] = await db
    .update(mailAccountTable)
    .set(patch)
    .where(
      and(
        eq(mailAccountTable.id, accountId),
        eq(mailAccountTable.userId, userId),
      ),
    )
    .returning();

  return serializeMailAccount(updated ?? current);
}
