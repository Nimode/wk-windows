import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";
import type { MailMessageFilters } from "@/types/mail";

export const MAIL_PAGE_SIZE = 50;

async function listMailMessages(filters: MailMessageFilters, offset: number) {
  const response = await client.mail.messages.$get({
    query: {
      view: filters.view,
      accountId: filters.accountId,
      unread: filters.unreadOnly ? "true" : undefined,
      q: filters.q.trim() || undefined,
      limit: String(MAIL_PAGE_SIZE),
      offset: String(offset),
    },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default listMailMessages;
