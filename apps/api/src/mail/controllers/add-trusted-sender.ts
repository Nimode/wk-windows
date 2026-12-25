import { and, eq } from "drizzle-orm";
import db from "../../database";
import { mailTrustedSenderTable } from "../../database/schema";
import { ApiError } from "../../errors/api-error";
import { normalizeSenderAddress } from "../normalize-sender-address";
import { trustedSenderColumns } from "./list-trusted-senders";

/** Adding an address twice returns the existing entry. */
export async function addTrustedSender(userId: string, address: string) {
  const normalized = normalizeSenderAddress(address);
  if (!normalized) {
    throw new ApiError(400, {
      message: "Expected an email address",
      code: "MAIL_SENDER_INVALID",
    });
  }
  await db
    .insert(mailTrustedSenderTable)
    .values({ userId, address: normalized })
    .onConflictDoNothing();
  const [row] = await db
    .select(trustedSenderColumns)
    .from(mailTrustedSenderTable)
    .where(
      and(
        eq(mailTrustedSenderTable.userId, userId),
        eq(mailTrustedSenderTable.address, normalized),
      ),
    )
    .limit(1);
  if (!row) throw new Error("Trusted sender insert returned no row");
  return row;
}
