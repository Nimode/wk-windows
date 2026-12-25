import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import {
  mailAccountTable,
  mailMessageTable,
  userTable,
} from "../database/schema";
import {
  createMigratedTestDb,
  type TestDb,
} from "../mail/testing/migrated-test-db";

const state = vi.hoisted(() => ({ db: undefined as unknown as TestDb }));

vi.mock("../database", async () => {
  const { databaseProxy: proxy } =
    await import("../mail/testing/migrated-test-db");
  return { default: proxy(() => state.db) };
});

const { getDesktopMailUnread } = await import("./desktop-mail-unread");

let close: () => Promise<void>;

function account(id: string, label: string, sortOrder: number, enabled = true) {
  return {
    id,
    userId: "u1",
    label,
    email: `${id}@qq.com`,
    provider: "qq",
    host: "imap.qq.com",
    port: 993,
    username: `${id}@qq.com`,
    password: "mail:v1:x",
    enabled,
    sortOrder,
  };
}

function message(
  id: string,
  accountId: string,
  uid: number,
  overrides: { folder?: "inbox" | "trash"; isRead?: boolean } = {},
) {
  return {
    id,
    accountId,
    userId: "u1",
    uid,
    uidValidity: 1,
    sentAt: new Date(),
    folder: overrides.folder ?? "inbox",
    isRead: overrides.isRead ?? false,
  };
}

beforeAll(async () => {
  const { client, db } = await createMigratedTestDb();
  state.db = db;
  close = () => client.close();
  await db
    .insert(userTable)
    .values({ id: "u1", name: "Alice", email: "a@example.com" });
}, 120_000);

afterAll(async () => {
  await close?.();
});

beforeEach(async () => {
  await state.db.delete(mailAccountTable);
});

describe("getDesktopMailUnread", () => {
  it("is empty without accounts", async () => {
    expect(await getDesktopMailUnread()).toEqual({ count: 0, accounts: [] });
  });

  it("lists enabled accounts in the user's order with their INBOX unread", async () => {
    await state.db
      .insert(mailAccountTable)
      .values([
        account("work", "工作 QQ", 1),
        account("home", "家里 163", 0),
        account("paused", "Paused", 2, false),
      ]);
    await state.db
      .insert(mailMessageTable)
      .values([
        message("m1", "work", 1),
        message("m2", "work", 2),
        message("m3", "work", 3, { isRead: true }),
        message("m4", "work", 4, { folder: "trash" }),
        message("m5", "paused", 1),
      ]);

    expect(await getDesktopMailUnread()).toEqual({
      count: 3,
      accounts: [
        { label: "家里 163", count: 0 },
        { label: "工作 QQ", count: 2 },
      ],
    });
  });
});
