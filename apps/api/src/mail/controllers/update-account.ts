import { and, eq } from "drizzle-orm";
import type { z } from "../../openapi";
import db from "../../database";
import { mailAccountTable } from "../../database/schema";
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
  if (body.username !== undefined) patch.username = body.username || email;
  // An empty password keeps the stored one.
  if (body.password) patch.password = encryptMailPassword(body.password);

  // Another server or login is another mailbox: start over with its window.
  const mailboxChanged =
    (patch.host !== undefined && patch.host !== current.host) ||
    (patch.port !== undefined && patch.port !== current.port) ||
    (patch.username !== undefined && patch.username !== current.username);
  if (mailboxChanged) {
    patch.uidValidity = null;
    patch.lastSeenUid = null;
  }
  if (mailboxChanged || patch.password) {
    patch.lastSyncStatus = null;
    patch.lastSyncErrorCode = null;
    patch.lastSyncError = null;
  }

  const hasChanges = Object.values(patch).some((value) => value !== undefined);
  if (!hasChanges) return serializeMailAccount(current);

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
