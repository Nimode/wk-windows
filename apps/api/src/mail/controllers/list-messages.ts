import { and, desc, eq, ilike, or, type SQL } from "drizzle-orm";
import db from "../../database";
import { mailMessageTable } from "../../database/schema";
import { escapeLikePattern } from "../../search/like-pattern";
import type { MailView } from "../folders";

type ListMailMessagesInput = {
  view?: MailView;
  accountId?: string;
  unreadOnly?: boolean;
  q?: string;
  limit: number;
  offset: number;
};

export const mailMessageSummaryColumns = {
  id: mailMessageTable.id,
  accountId: mailMessageTable.accountId,
  folder: mailMessageTable.folder,
  subject: mailMessageTable.subject,
  fromName: mailMessageTable.fromName,
  fromAddress: mailMessageTable.fromAddress,
  sentAt: mailMessageTable.sentAt,
  snippet: mailMessageTable.snippet,
  hasAttachments: mailMessageTable.hasAttachments,
  isRead: mailMessageTable.isRead,
  isFlagged: mailMessageTable.isFlagged,
};

/** Starred is flagged INBOX mail; flagged mail in the trash is not listed. */
export function mailViewConditions(view: MailView): SQL[] {
  if (view === "trash") return [eq(mailMessageTable.folder, "trash")];
  const inbox = eq(mailMessageTable.folder, "inbox");
  return view === "starred"
    ? [inbox, eq(mailMessageTable.isFlagged, true)]
    : [inbox];
}

/** Newest first. Bodies are left out to keep list payloads small. */
export async function listMailMessages(
  userId: string,
  {
    view = "inbox",
    accountId,
    unreadOnly,
    q,
    limit,
    offset,
  }: ListMailMessagesInput,
) {
  const conditions: SQL[] = [
    eq(mailMessageTable.userId, userId),
    ...mailViewConditions(view),
  ];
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
