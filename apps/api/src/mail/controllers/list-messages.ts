import { and, desc, eq, ilike, or, type SQL } from "drizzle-orm";
import db from "../../database";
import { mailMessageTable } from "../../database/schema";
import { escapeLikePattern } from "../../search/like-pattern";

type ListMailMessagesInput = {
  accountId?: string;
  unreadOnly?: boolean;
  q?: string;
  limit: number;
  offset: number;
};

export const mailMessageSummaryColumns = {
  id: mailMessageTable.id,
  accountId: mailMessageTable.accountId,
  subject: mailMessageTable.subject,
  fromName: mailMessageTable.fromName,
  fromAddress: mailMessageTable.fromAddress,
  sentAt: mailMessageTable.sentAt,
  snippet: mailMessageTable.snippet,
  hasAttachments: mailMessageTable.hasAttachments,
  isRead: mailMessageTable.isRead,
};

/** Newest first. Bodies are left out to keep list payloads small. */
export async function listMailMessages(
  userId: string,
  { accountId, unreadOnly, q, limit, offset }: ListMailMessagesInput,
) {
  const conditions: SQL[] = [eq(mailMessageTable.userId, userId)];
  if (accountId) conditions.push(eq(mailMessageTable.accountId, accountId));
  if (unreadOnly) conditions.push(eq(mailMessageTable.isRead, false));
  if (q) {
    const pattern = `%${escapeLikePattern(q)}%`;
    const search = or(
      ilike(mailMessageTable.subject, pattern),
      ilike(mailMessageTable.fromName, pattern),
      ilike(mailMessageTable.fromAddress, pattern),
      ilike(mailMessageTable.snippet, pattern),
    );
    if (search) conditions.push(search);
  }

  const rows = await db
    .select(mailMessageSummaryColumns)
    .from(mailMessageTable)
    .where(and(...conditions))
    .orderBy(desc(mailMessageTable.sentAt), desc(mailMessageTable.id))
    .limit(limit + 1)
    .offset(offset);

  return {
    items: rows.slice(0, limit),
    nextOffset: rows.length > limit ? offset + limit : null,
  };
}
