import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { notificationTable } from "../database/schema";
import {
  createMigratedTestDb,
  type TestDb,
} from "../mail/testing/migrated-test-db";
import { parseReminderCursor } from "./reminder-cursor";

const state = vi.hoisted(() => ({ db: undefined as unknown as TestDb }));

vi.mock("../database", async () => {
  const { databaseProxy } = await import("../mail/testing/migrated-test-db");
  return { default: databaseProxy(() => state.db) };
});

const { getDesktopReminders } = await import("./desktop-reminders");

let close: () => Promise<void>;
let exec: (sql: string) => Promise<unknown>;

beforeAll(async () => {
  const { client, db } = await createMigratedTestDb();
  state.db = db;
  close = () => client.close();
  exec = (sql) => client.exec(sql);
  await client.exec(`
    INSERT INTO "user" (id, name, email) VALUES
      ('u1', 'Alice', 'a@example.com'),
      ('u2', 'Bob', 'b@example.com');
  `);
}, 120_000);

afterAll(async () => {
  await close?.();
});

beforeEach(async () => {
  await state.db.delete(notificationTable);
});

function reminder(
  id: string,
  createdAt: string,
  overrides: {
    type?: string;
    isRead?: boolean;
    userId?: string;
    eventData?: string;
  } = {},
) {
  const eventData =
    overrides.eventData ??
    `'{"taskTitle":"写周报","leadTimeMinutes":60}'::jsonb`;
  return `('${id}', '${overrides.userId ?? "u1"}', '${overrides.type ?? "due_date_reminder"}', ${eventData}, ${overrides.isRead ?? false}, '${createdAt}'::timestamptz)`;
}

async function insert(...rows: string[]) {
  await exec(
    `INSERT INTO notification (id, user_id, type, event_data, is_read, created_at) VALUES ${rows.join(",")};`,
  );
}

const cursorAt = (value: string) => {
  const cursor = parseReminderCursor(value);
  if (!cursor) throw new Error(`bad cursor ${value}`);
  return cursor;
};

describe("getDesktopReminders", () => {
  it("only reports where the stream ends without a cursor", async () => {
    await insert(
      reminder("a", "2026-03-01T08:00:00.000001Z"),
      reminder("b", "2026-03-01T08:00:00.000002Z", { isRead: true }),
      reminder("c", "2026-03-01T09:00:00Z", { type: "task_comment" }),
    );
    expect(await getDesktopReminders(undefined)).toEqual({
      items: [],
      total: 0,
      cursor: "2026-03-01T08:00:00.000002Z~b",
    });
  });

  it("starts from now when there are no reminders yet", async () => {
    const before = Date.now();
    const result = await getDesktopReminders(undefined);
    expect(result.items).toEqual([]);
    const cursor = cursorAt(result.cursor);
    expect(cursor.id).toBe("");
    expect(Date.parse(cursor.createdAt)).toBeGreaterThanOrEqual(before - 1000);
  });

  it("lists unread reminders after the cursor, oldest first, in Chinese", async () => {
    await insert(
      reminder("old", "2026-03-01T08:00:00Z"),
      reminder("n2", "2026-03-01T08:00:02Z", {
        type: "task_overdue",
        userId: "u2",
        eventData: `'{"taskTitle":"交房租"}'::jsonb`,
      }),
      reminder("n1", "2026-03-01T08:00:01Z"),
      reminder("read", "2026-03-01T08:00:03Z", { isRead: true }),
      reminder("other", "2026-03-01T08:00:04Z", { type: "task_comment" }),
    );

    const result = await getDesktopReminders(
      cursorAt("2026-03-01T08:00:00.000000Z~old"),
    );
    expect(result).toEqual({
      items: [
        {
          id: "n1",
          createdAt: "2026-03-01T08:00:01.000Z",
          title: "任务即将到期",
          body: "写周报 将在 1 小时 后到期",
        },
        {
          id: "n2",
          createdAt: "2026-03-01T08:00:02.000Z",
          title: "任务已逾期",
          body: "交房租 已超过截止日期",
        },
      ],
      total: 2,
      cursor: "2026-03-01T08:00:02.000000Z~n2",
    });
  });

  it("orders reminders created at the same instant by id", async () => {
    const at = "2026-03-01T08:00:00.123456Z";
    await insert(reminder("x2", at), reminder("x1", at), reminder("x3", at));

    const first = await getDesktopReminders(cursorAt(`${at}~x1`));
    expect(first.items.map((item) => item.id)).toEqual(["x2", "x3"]);
    expect(first.cursor).toBe(`${at}~x3`);
    expect((await getDesktopReminders(cursorAt(first.cursor))).items).toEqual(
      [],
    );
  });

  it("keeps the cursor when nothing is new", async () => {
    const result = await getDesktopReminders(
      cursorAt("2026-03-01T08:00:00Z~zz"),
    );
    expect(result).toEqual({
      items: [],
      total: 0,
      cursor: "2026-03-01T08:00:00Z~zz",
    });
  });

  it("returns at most 20 but counts and passes every new reminder", async () => {
    const rows = Array.from({ length: 23 }, (_, index) =>
      reminder(
        `r${String(index).padStart(2, "0")}`,
        `2026-03-01T08:00:${String(index).padStart(2, "0")}Z`,
      ),
    );
    await insert(...rows);

    const result = await getDesktopReminders(cursorAt("2026-03-01T07:00:00Z"));
    expect(result.items).toHaveLength(20);
    expect(result.items[0]?.id).toBe("r00");
    expect(result.total).toBe(23);
    expect(result.cursor).toBe("2026-03-01T08:00:22.000000Z~r22");
  });

  it("shortens very long text so a full batch stays small", async () => {
    await insert(
      reminder("long", "2026-03-01T08:00:00Z", {
        type: "task_overdue",
        eventData: `'{"taskTitle":"${"长".repeat(500)}"}'::jsonb`,
      }),
    );
    const [item] = (await getDesktopReminders(cursorAt("2026-03-01T07:00:00Z")))
      .items;
    expect(Array.from(item?.body ?? "")).toHaveLength(200);
    expect(item?.body.endsWith("…")).toBe(true);
  });

  it("falls back to the stored text when the payload cannot be worded", async () => {
    await exec(`
      INSERT INTO notification (id, user_id, type, title, content, event_data, created_at)
      VALUES ('raw', 'u1', 'due_date_reminder', '自定义', '内容', NULL, '2026-03-01T08:00:00Z');
    `);
    const result = await getDesktopReminders(cursorAt("2026-03-01T07:00:00Z"));
    expect(result.items).toEqual([
      {
        id: "raw",
        createdAt: "2026-03-01T08:00:00.000Z",
        title: "自定义",
        body: "内容",
      },
    ]);
  });
});
