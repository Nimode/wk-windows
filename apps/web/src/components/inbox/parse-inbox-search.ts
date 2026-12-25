export type InboxSearch = { notification?: string };

/** `?notification=<id>` opens that notification, as the sidebar bell does. */
export function parseInboxSearch(search: Record<string, unknown>): InboxSearch {
  const { notification } = search;
  return typeof notification === "string" &&
    notification.length > 0 &&
    notification.length <= 64
    ? { notification }
    : {};
}
