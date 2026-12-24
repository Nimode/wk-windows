import { asc, eq } from "drizzle-orm";
import db from "../../database";
import { mailAccountTable } from "../../database/schema";
import { serializeMailAccount } from "../serialize-account";

export async function listMailAccounts(userId: string) {
  const rows = await db
    .select()
    .from(mailAccountTable)
    .where(eq(mailAccountTable.userId, userId))
    .orderBy(asc(mailAccountTable.createdAt), asc(mailAccountTable.id));

  return rows.map(serializeMailAccount);
}
