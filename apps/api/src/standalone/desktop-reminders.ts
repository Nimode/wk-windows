import { and, asc, desc, inArray, type SQL, sql } from "drizzle-orm";
import db from "../database";
import { notificationTable } from "../database/schema";
import { getLocalizedDeliveryContent } from "../notification-preferences/delivery-copy";
import { formatReminderCursor, type ReminderCursor } from "./reminder-cursor";

export const DESKTOP_REMINDER_TYPES = ["due_date_reminder", "task_overdue"];
export const DESKTOP_REMINDER_LIMIT = 20;
// Windows cuts toast text far earlier; the cap keeps the tray's small
// response buffer enough for a full batch even with very long task titles.
const TITLE_MAX = 80;
const BODY_MAX = 200;

function clip(text: string, max: number) {
  const characters = Array.from(text);
  return characters.length > max
    ? `${characters.slice(0, max - 1).join("")}…`
    : text;
}
// The tray speaks Chinese, like the rest of the desktop shell.
const LOCALE = "zh-CN";

// Microsecond precision, so a cursor never skips or repeats a notification
// created in the same millisecond.
const createdAtText = sql<string>`to_char(${notificationTable.createdAt} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`;

const isReminder = inArray(notificationTable.type, DESKTOP_REMINDER_TYPES);
const isUnread = sql`coalesce(${notificationTable.isRead}, false) = false`;

function after(cursor: ReminderCursor): SQL {
  return sql`(${notificationTable.createdAt}, ${notificationTable.id}) > (${cursor.createdAt}::timestamptz, ${cursor.id})`;
}

async function newest(conditions: SQL[]) {
  const [row] = await db
    .select({
      createdAt: createdAtText,
      id: notificationTable.id,
      total: sql<number>`(count(*) over ())::integer`,
    })
    .from(notificationTable)
    .where(and(...conditions))
    .orderBy(desc(notificationTable.createdAt), desc(notificationTable.id))
    .limit(1);
  return row;
}

/**
 * Due-date and overdue reminders for Windows notifications. The desktop app
 * has a single local user, so every local user's reminders count.
 *
 * Without a cursor nothing is listed: the answer only says where the stream
 * ends now, so starting WK never replays old reminders. With one, unread
 * reminders created after it come oldest first (at most 20), with how many
 * there are in all and a cursor past every one of them.
 */
export async function getDesktopReminders(cursor: ReminderCursor | undefined) {
  if (!cursor) {
    const last = await newest([isReminder]);
    if (last) {
      return {
        items: [],
        total: 0,
        cursor: formatReminderCursor(last.createdAt, last.id),
      };
    }
    // Nothing yet: start from now, so the first reminder ever is shown.
    return {
      items: [],
      total: 0,
      cursor: formatReminderCursor(new Date().toISOString(), ""),
    };
  }

  const conditions = [isReminder, isUnread, after(cursor)];
  const [rows, last] = await Promise.all([
    db
      .select({
        id: notificationTable.id,
        createdAt: notificationTable.createdAt,
        type: notificationTable.type,
        title: notificationTable.title,
        content: notificationTable.content,
        eventData: notificationTable.eventData,
      })
      .from(notificationTable)
      .where(and(...conditions))
      .orderBy(asc(notificationTable.createdAt), asc(notificationTable.id))
      .limit(DESKTOP_REMINDER_LIMIT),
    newest(conditions),
  ]);

  return {
    items: rows.map((row) => {
      const eventData =
        row.eventData &&
        typeof row.eventData === "object" &&
        !Array.isArray(row.eventData)
          ? (row.eventData as Record<string, unknown>)
          : {};
      const copy = getLocalizedDeliveryContent(row.type, eventData, LOCALE) ?? {
        title: row.title ?? "",
        body: row.content ?? "",
      };
      return {
        id: row.id,
        createdAt: row.createdAt.toISOString(),
        title: clip(copy.title, TITLE_MAX),
        body: clip(copy.body, BODY_MAX),
      };
    }),
    total: last?.total ?? 0,
    cursor: last
      ? formatReminderCursor(last.createdAt, last.id)
      : formatReminderCursor(cursor.createdAt, cursor.id),
  };
}
