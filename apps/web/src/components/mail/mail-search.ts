export type MailSearch = { account?: string; message?: string };

function idParam(value: unknown) {
  return typeof value === "string" && value.length > 0 && value.length <= 64
    ? value
    : undefined;
}

/**
 * `?account=<id>` names the mailbox and `&message=<id>` a message to open in
 * it, as quick notes link to their mail; anything else is dropped.
 */
export function parseMailSearch(search: Record<string, unknown>): MailSearch {
  const account = idParam(search.account);
  if (!account) return {};
  const message = idParam(search.message);
  return message ? { account, message } : { account };
}
