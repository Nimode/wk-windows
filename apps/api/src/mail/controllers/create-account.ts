import { sql } from "drizzle-orm";
import type { z } from "../../openapi";
import db from "../../database";
import { mailAccountTable } from "../../database/schema";
import {
  normalizeMailPassword,
  resolveLoginUsername,
} from "../login-credentials";
import { encryptMailPassword } from "../password-crypto";
import type { createMailAccountBody } from "../schema";
import { serializeMailAccount } from "../serialize-account";

export async function createMailAccount(
  userId: string,
  body: z.infer<typeof createMailAccountBody>,
) {
  const [account] = await db
    .insert(mailAccountTable)
    .values({
      userId,
      label: body.label,
      email: body.email,
      provider: body.provider,
      host: body.host,
      port: body.port,
      secure: body.secure,
      username: resolveLoginUsername(body),
      password: encryptMailPassword(
        normalizeMailPassword(body.provider, body.password),
      ),
      enabled: body.enabled,
      syncIntervalMinutes: body.syncIntervalMinutes,
      // New accounts go last in the user's order.
      sortOrder: sql`(SELECT COALESCE(MAX(${mailAccountTable.sortOrder}) + 1, 0) FROM ${mailAccountTable} WHERE ${mailAccountTable.userId} = ${userId})`,
    })
    .returning();

  if (!account) throw new Error("Mail account insert returned no row");
  return serializeMailAccount(account);
}
