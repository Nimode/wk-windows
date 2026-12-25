import type { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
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
  mailFolderStateTable,
  mailMessageTable,
  userTable,
} from "../../database/schema";
import type { FakeFolder } from "../testing/fake-imap-client";
import type { TestDb } from "../testing/migrated-test-db";

const state = vi.hoisted(() => ({
  db: undefined as unknown as TestDb,
  // Fake server per login name (= account email).
  servers: new Map<string, Record<string, FakeFolder>>(),
  options: {} as { copyUid?: boolean; failOn?: Set<string> },
  connections: [] as string[],
  calls: [] as string[],
  followUps: [] as string[],
}));

vi.mock("../../database", async () => {
  const { databaseProxy } = await import("../testing/migrated-test-db");
  return { default: databaseProxy(() => state.db) };
});

vi.mock("../imap/create-imap-client", async () => {
  const { createFakeImapClient } = await import("../testing/fake-imap-client");
  return {
    withImapClient: async (
      settings: { username: string },
      work: (client: unknown) => unknown,
    ) => {
      state.connections.push(settings.username);
      const folders = state.servers.get(settings.username);
      if (!folders)
        throw Object.assign(new Error("refused"), { code: "ECONNREFUSED" });
      const fake = createFakeImapClient({ folders, ...state.options });
      try {
        return await work(fake.client);
      } finally {
        state.calls.push(...fake.calls);
      }
    },
  };
});

vi.mock("../sync/request-folder-sync", () => ({
  requestFolderSync: (accountId: string, role: string) => {
    state.followUps.push(`${accountId}:${role}`);
  },
}));

const { createMigratedTestDb } = await import("../testing/migrated-test-db");
const { fakeFolder } = await import("../testing/fake-imap-client");
const { createMailAccount } = await import("./create-account");
const { applyMailMessageAction } = await import("./apply-message-action");
const { setMailMessageRead } = await import("./set-message-read");
const { updateMailSettings } = await import("./update-mail-settings");
const { emptyMailTrash } = await import("./empty-trash");
const { storeMessage } = await import("../sync/store-message");

const ALICE = "user_alice";
let client: PGlite;
const savedKey = process.env.NOTIFICATION_SECRET_ENCRYPTION_KEY;

async function addAccount(email: string, trash: string | null = "Trash") {
  const account = await createMailAccount(ALICE, {
    label: email,
    email,
    provider: "qq",
    host: "imap.qq.com",
    port: 993,
    secure: true,
    password: "secret-code",
    enabled: true,
    syncIntervalMinutes: 5,
  });
  await state.db.insert(mailFolderStateTable).values({
    accountId: account.id,
    role: "inbox",
    path: "INBOX",
    uidValidity: 1,
    lastSeenUid: 10,
  });
  if (trash) {
    await state.db.insert(mailFolderStateTable).values({
      accountId: account.id,
      role: "trash",
      path: trash,
      uidValidity: 2,
      lastSeenUid: 20,
    });
  }
  return account;
}

async function addMessage(
  accountId: string,
  uid: number,
  folder: "inbox" | "trash" = "inbox",
  flags: { isRead?: boolean; isFlagged?: boolean } = {},
) {
  await storeMessage(
    { id: accountId, userId: ALICE },
    folder === "inbox" ? 1 : 2,
    {
      uid,
      messageId: `<${accountId}-${folder}-${uid}@x>`,
      subject: `Subject ${uid}`,
      fromName: null,
      fromAddress: "sender@example.com",
      toAddresses: [],
      ccAddresses: [],
      sentAt: new Date(Date.UTC(2026, 2, uid)),
      snippet: "",
      html: null,
      htmlTruncated: false,
      text: "body",
      textTruncated: false,
      oversized: false,
      attachments: [],
      ...flags,
    },
    folder,
  );
  const [row] = await state.db
    .select()
    .from(mailMessageTable)
    .where(eq(mailMessageTable.messageId, `<${accountId}-${folder}-${uid}@x>`));
  if (!row) throw new Error("fixture missing");
  return row;
}

async function rowById(id: string) {
  const [row] = await state.db
    .select()
    .from(mailMessageTable)
    .where(eq(mailMessageTable.id, id));
  return row;
}

beforeAll(async () => {
  process.env.NOTIFICATION_SECRET_ENCRYPTION_KEY = "test-only-mail-key";
  const created = await createMigratedTestDb();
  client = created.client;
  state.db = created.db;
  await state.db
    .insert(userTable)
    .values({ id: ALICE, name: "Alice", email: "alice@example.com" });
}, 120_000);

afterAll(async () => {
  if (savedKey === undefined)
    delete process.env.NOTIFICATION_SECRET_ENCRYPTION_KEY;
  else process.env.NOTIFICATION_SECRET_ENCRYPTION_KEY = savedKey;
  await client?.close();
});

beforeEach(async () => {
  await state.db.delete(mailAccountTable);
  await updateMailSettings(ALICE, { syncReadOnOpen: true });
  state.servers.clear();
  state.options = {};
  state.connections = [];
  state.calls = [];
  state.followUps = [];
});

describe("applyMailMessageAction", () => {
  it("batches per account and mailbox over one connection each", async () => {
    const qq = await addAccount("a@qq.com");
    const other = await addAccount("b@qq.com");
    state.servers.set("a@qq.com", {
      INBOX: fakeFolder(1, { 1: [], 2: [], 3: [] }),
      Trash: fakeFolder(2, { 5: [] }),
    });
    state.servers.set("b@qq.com", { INBOX: fakeFolder(1, { 1: [] }) });
    const ids = [
      (await addMessage(qq.id, 1)).id,
      (await addMessage(qq.id, 3)).id,
      (await addMessage(qq.id, 2)).id,
      (await addMessage(qq.id, 5, "trash")).id,
      (await addMessage(other.id, 1)).id,
    ];

    const result = await applyMailMessageAction(ALICE, "markRead", ids);

    expect(result.failedIds).toEqual([]);
    expect(state.connections.sort()).toEqual(["a@qq.com", "b@qq.com"]);
    expect(state.calls).toEqual(
      expect.arrayContaining([
        "STORE 1:3 +FLAGS \\Seen",
        "STORE 5 +FLAGS \\Seen",
        "STORE 1 +FLAGS \\Seen",
      ]),
    );
    expect(state.calls.filter((call) => call.startsWith("STORE"))).toHaveLength(
      3,
    );
    for (const id of ids) expect((await rowById(id))?.isRead).toBe(true);
  });

  it("rolls the local change back when the server refuses", async () => {
    const account = await addAccount("a@qq.com");
    state.servers.set("a@qq.com", { INBOX: fakeFolder(1, { 1: [], 2: [] }) });
    state.options = { failOn: new Set(["store"]) };
    const starred = await addMessage(account.id, 1, "inbox", {
      isFlagged: true,
    });
    const plain = await addMessage(account.id, 2);

    const result = await applyMailMessageAction(ALICE, "unstar", [
      starred.id,
      plain.id,
    ]);

    expect(result.outcomes).toEqual([
      {
        accountId: account.id,
        folder: "inbox",
        ok: false,
        count: 2,
        errorCode: "command_failed",
        message: "The mail server rejected the command",
      },
    ]);
    expect(result.failedIds.sort()).toEqual([starred.id, plain.id].sort());
    expect((await rowById(starred.id))?.isFlagged).toBe(true);
    expect((await rowById(plain.id))?.isFlagged).toBe(false);
  });

  it("reports each account's failure on its own", async () => {
    const ok = await addAccount("a@qq.com");
    const down = await addAccount("down@qq.com");
    state.servers.set("a@qq.com", { INBOX: fakeFolder(1, { 1: [] }) });
    const good = await addMessage(ok.id, 1);
    const bad = await addMessage(down.id, 1);

    const result = await applyMailMessageAction(ALICE, "markRead", [
      good.id,
      bad.id,
    ]);

    expect(result.failedIds).toEqual([bad.id]);
    expect(
      result.outcomes.find((outcome) => outcome.accountId === down.id),
    ).toMatchObject({ ok: false, errorCode: "connection_failed" });
    expect((await rowById(good.id))?.isRead).toBe(true);
    expect((await rowById(bad.id))?.isRead).toBe(false);
  });

  it("refuses to act when the mailbox was reset", async () => {
    const account = await addAccount("a@qq.com");
    const folders = { INBOX: fakeFolder(99, { 1: [] }) };
    state.servers.set("a@qq.com", folders);
    const message = await addMessage(account.id, 1);

    const result = await applyMailMessageAction(ALICE, "markRead", [
      message.id,
    ]);

    expect(result.outcomes[0]).toMatchObject({ errorCode: "mailbox_changed" });
    expect(folders.INBOX.messages.get(1)?.flags.size).toBe(0);
    expect((await rowById(message.id))?.isRead).toBe(false);
  });

  it("moves deleted mail to Trash and follows its new UID", async () => {
    const account = await addAccount("a@qq.com");
    state.servers.set("a@qq.com", {
      INBOX: fakeFolder(1, { 4: [] }),
      Trash: fakeFolder(2, { 20: [] }),
    });
    const message = await addMessage(account.id, 4);

    await applyMailMessageAction(ALICE, "delete", [message.id]);

    expect(await rowById(message.id)).toMatchObject({
      folder: "trash",
      uid: 21,
      uidValidity: 2,
    });
    expect(state.followUps).toEqual([`${account.id}:trash`]);
  });

  it("drops the row when the server reports no new UID", async () => {
    const account = await addAccount("a@qq.com");
    state.servers.set("a@qq.com", {
      INBOX: fakeFolder(1, { 4: [] }),
      Trash: fakeFolder(2),
    });
    state.options = { copyUid: false };
    const message = await addMessage(account.id, 4);

    await applyMailMessageAction(ALICE, "delete", [message.id]);

    expect(await rowById(message.id)).toBeUndefined();
    expect(state.followUps).toEqual([`${account.id}:trash`]);
  });

  it("never deletes permanently when the account has no Trash", async () => {
    const account = await addAccount("a@qq.com", null);
    const folders = { INBOX: fakeFolder(1, { 4: [] }) };
    state.servers.set("a@qq.com", folders);
    const message = await addMessage(account.id, 4);

    const result = await applyMailMessageAction(ALICE, "delete", [message.id]);

    expect(result.outcomes[0]).toMatchObject({
      errorCode: "trash_unavailable",
    });
    expect(folders.INBOX.messages.has(4)).toBe(true);
    expect((await rowById(message.id))?.folder).toBe("inbox");
  });

  it("restores, deletes forever and empties the trash", async () => {
    const account = await addAccount("a@qq.com");
    const folders = {
      INBOX: fakeFolder(1, { 1: [] }),
      Trash: fakeFolder(2, { 5: [], 6: [], 7: [] }),
    };
    state.servers.set("a@qq.com", folders);
    const restored = await addMessage(account.id, 5, "trash");
    const forever = await addMessage(account.id, 6, "trash");
    const rest = await addMessage(account.id, 7, "trash");
    const inbox = await addMessage(account.id, 1);

    // Restore and delete forever ignore INBOX mail.
    expect(
      (await applyMailMessageAction(ALICE, "restore", [restored.id, inbox.id]))
        .skipped,
    ).toBe(1);
    expect(await rowById(restored.id)).toMatchObject({
      folder: "inbox",
      uid: 2,
    });
    await applyMailMessageAction(ALICE, "deleteForever", [forever.id]);
    expect(await rowById(forever.id)).toBeUndefined();

    const emptied = await emptyMailTrash(ALICE, account.id);
    expect(emptied.outcomes).toMatchObject([{ ok: true, count: 1 }]);
    expect(await rowById(rest.id)).toBeUndefined();
    expect([...folders.Trash.messages.keys()]).toEqual([]);
    expect(state.calls).toContain("EXPUNGE 7");
    expect(await rowById(inbox.id)).toBeDefined();
  });

  it("does not log in again after a rejected login", async () => {
    const account = await addAccount("a@qq.com");
    state.servers.set("a@qq.com", { INBOX: fakeFolder(1, { 1: [] }) });
    await state.db
      .update(mailAccountTable)
      .set({ lastSyncStatus: "error", lastSyncErrorCode: "auth_failed" })
      .where(eq(mailAccountTable.id, account.id));
    const message = await addMessage(account.id, 1);

    const result = await applyMailMessageAction(ALICE, "markRead", [
      message.id,
    ]);

    expect(state.connections).toEqual([]);
    expect(result.outcomes[0]).toMatchObject({ errorCode: "auth_failed" });
    expect((await rowById(message.id))?.isRead).toBe(false);
  });
});

describe("opening mail", () => {
  it("marks it read on the server while sync-on-open is on", async () => {
    const account = await addAccount("a@qq.com");
    const folders = { INBOX: fakeFolder(1, { 1: [] }) };
    state.servers.set("a@qq.com", folders);
    const message = await addMessage(account.id, 1);

    await setMailMessageRead(ALICE, message.id, true, { opened: true });

    expect(folders.INBOX.messages.get(1)?.flags.has("\\Seen")).toBe(true);
    expect((await rowById(message.id))?.isRead).toBe(true);
  });

  it("only marks it read in WK while sync-on-open is off", async () => {
    await updateMailSettings(ALICE, { syncReadOnOpen: false });
    const account = await addAccount("a@qq.com");
    const folders = { INBOX: fakeFolder(1, { 1: [] }) };
    state.servers.set("a@qq.com", folders);
    const message = await addMessage(account.id, 1);

    await setMailMessageRead(ALICE, message.id, true, { opened: true });
    expect(state.connections).toEqual([]);
    expect((await rowById(message.id))?.isRead).toBe(true);

    // An explicit action still syncs.
    await setMailMessageRead(ALICE, message.id, false);
    await setMailMessageRead(ALICE, message.id, true);
    expect(state.connections).toHaveLength(2);
    expect(folders.INBOX.messages.get(1)?.flags.has("\\Seen")).toBe(true);
  });

  it("fails clearly and stays unread when the server refuses", async () => {
    const account = await addAccount("a@qq.com");
    state.servers.set("a@qq.com", { INBOX: fakeFolder(1, { 1: [] }) });
    state.options = { failOn: new Set(["store"]) };
    const message = await addMessage(account.id, 1);

    await expect(
      setMailMessageRead(ALICE, message.id, true, { opened: true }),
    ).rejects.toMatchObject({ status: 502, code: "MAIL_SYNC_FAILED" });
    expect((await rowById(message.id))?.isRead).toBe(false);
  });
});
