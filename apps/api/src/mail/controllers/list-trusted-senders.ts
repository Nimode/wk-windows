import { asc, eq } from "drizzle-orm";
import db from "../../database";
import { mailTrustedSenderTable } from "../../database/schema";

export const trustedSenderColumns = {
  id: mailTrustedSenderTable.id,
  address: mailTrustedSenderTable.address,
  createdAt: mailTrustedSenderTable.createdAt,
};

export async function listTrustedSenders(userId: string) {
  return db
    .select(trustedSenderColumns)
    .from(mailTrustedSenderTable)
    .where(eq(mailTrustedSenderTable.userId, userId))
    .orderBy(asc(mailTrustedSenderTable.address));
}
