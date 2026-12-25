/**
 * Position in the reminder stream: the notification's creation time with
 * microseconds (as PostgreSQL stores it) and its id to order ties, written
 * `2026-03-01T08:00:00.123456Z~<id>`. The id part may be empty.
 */
export type ReminderCursor = { createdAt: string; id: string };

const CURSOR =
  /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?Z)(?:~([A-Za-z0-9_-]{0,64}))?$/;

/** Undefined for a missing value, null for one that is not a cursor. */
export function parseReminderCursor(
  value: string | undefined,
): ReminderCursor | null | undefined {
  if (value === undefined || value === "") return undefined;
  const match = CURSOR.exec(value);
  const createdAt = match?.[1];
  if (!createdAt || Number.isNaN(Date.parse(createdAt))) return null;
  return { createdAt, id: match[2] ?? "" };
}

export function formatReminderCursor(createdAt: string, id: string) {
  return `${createdAt}~${id}`;
}
