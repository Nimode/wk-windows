import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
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
  mailAttachmentTable,
  mailFolderStateTable,
  mailMessageTable,
  mailTrustedSenderTable,
  userTable,
} from "../../database/schema";

// Controllers run against a real (in-memory) PostgreSQL migrated with the
// shipped migrations, so this also proves the mail migration applies.
const state = vi.hoisted(() => ({
  db: undefined as unknown as ReturnType<typeof drizzle>,
}));

vi.mock("../../database", () => ({
  default: new Proxy(
    {},
    {
      get(_target, property) {
        const value = Reflect.get(state.db, property);
        return typeof value === "function" ? value.bind(state.db) : value;
      },
    },
  ),
}));

// Marking mail read writes \Seen to the server; answer from a fake one.
vi.mock("../imap/create-imap-client", async () => {
  const { createFakeImapClient, fakeFolder } =
    await import("../testing/fake-imap-client");
  const uids = Object.fromEntries(
    Array.from({ length: 10 }, (_, index) => [index + 1, []]),
  );
  return {
    withImapClient: (_settings: unknown, work: (client: unknown) => unknown) =>
      work(
        createFakeImapClient({ folders: { INBOX: fakeFolder(1, uids) } })
          .client,
      ),
  };
});

const { createMailAccount } = await import("./create-account");
const { deleteMailAccount } = await import("./delete-account");
const { getMailMessage } = await import("./get-message");
const { getMailUnreadCount } = await import("./get-unread-count");
const { listMailAccounts } = await import("./list-accounts");
const { reorderMailAccounts } = await import("./reorder-accounts");
const { listMailMessages } = await import("./list-messages");
const { openMailAttachment } = await import("./open-attachment");
const { setMailMessageRead } = await import("./set-message-read");
const { syncMailNow } = await import("./sync-now");
const { testMailConnection } = await import("./test-connection");
const { updateMailAccount } = await import("./update-account");
const { storeMessage } = await import("../sync/store-message");
const { applyMailMessageAction } = await import("./apply-message-action");
const { emptyMailTrash } = await import("./empty-trash");
const { getMailViewCounts } = await import("./get-view-counts");
const { getMailSettings } = await import("./get-mail-settings");
const { updateMailSettings } = await import("./update-mail-settings");
const { addTrustedSender } = await import("./add-trusted-sender");
const { listTrustedSenders } = await import("./list-trusted-senders");
const { removeTrustedSender } = await import("./remove-trusted-sender");

const ALICE = "user_alice";
const BOB = "user_bob";
let client: PGlite;
const savedKey = process.env.NOTIFICATION_SECRET_ENCRYPTION_KEY;

const accountInput = {
  label: "Work",
  email: "alice@qq.com",
  provider: "qq" as const,
  host: "imap.qq.com",
  port: 993,
  secure: true,
  password: "auth-code-123",
  enabled: true,
  syncIntervalMinutes: 5 as const,
};

function record(uid: number, messageId: string | null) {
  return {
    uid,
    messageId,
    subject: `Subject ${uid}`,
    fromName: "Sender",
    fromAddress: "sender@example.com",
    toAddresses: [],
    ccAddresses: [],
    sentAt: new Date(Date.UTC(2026, 2, uid)),
    snippet: `Preview ${uid}`,
    html: "<p>body</p>",
    htmlTruncated: false,
    text: "body",
    textTruncated: false,
    oversized: false,
    attachments: [
      {
        partId: "2",
        filename: "a.pdf",
        contentType: "application/pdf",
        size: 10,
      },
    ],
  };
}

async function expectStatus(promise: Promise<unknown>, status: number) {
  await expect(promise).rejects.toMatchObject({ status });
}

beforeAll(async () => {
  process.env.NOTIFICATION_SECRET_ENCRYPTION_KEY = "test-only-mail-key";
  client = new PGlite();
  state.db = drizzle(client);
  await migrate(state.db, {
    migrationsFolder: path.resolve(import.meta.dirname, "../../../drizzle"),
  });
  await state.db.insert(userTable).values([
    { id: ALICE, name: "Alice", email: "alice@example.com" },
    { id: BOB, name: "Bob", email: "bob@example.com" },
  ]);
}, 120_000);

afterAll(async () => {
  if (savedKey === undefined)
    delete process.env.NOTIFICATION_SECRET_ENCRYPTION_KEY;
  else process.env.NOTIFICATION_SECRET_ENCRYPTION_KEY = savedKey;
  await client?.close();
});

beforeEach(async () => {
  await state.db.delete(mailAccountTable);
  await state.db.delete(mailTrustedSenderTable);
});

describe("mail accounts", () => {
  it("stores the password encrypted and never returns it", async () => {
    const account = await createMailAccount(ALICE, accountInput);
    const [row] = await state.db
      .select()
      .from(mailAccountTable)
      .where(eq(mailAccountTable.id, account.id));

    expect(account).not.toHaveProperty("password");
    expect(JSON.stringify(account)).not.toContain("auth-code-123");
    expect(account).toMatchObject({
      hasPassword: true,
      username: "alice@qq.com",
    });
    expect(row?.password).toMatch(/^mail:v1:/);
    expect(row?.password).not.toContain("auth-code-123");
  });

  it("keeps the stored password when an edit sends an empty one", async () => {
    const account = await createMailAccount(ALICE, accountInput);
    const before = await state.db.select().from(mailAccountTable);

    await updateMailAccount(ALICE, account.id, {
      password: "",
      label: "Renamed",
    });
    const after = await state.db.select().from(mailAccountTable);

    expect(after[0]?.password).toBe(before[0]?.password);
    expect(after[0]?.label).toBe("Renamed");
  });

  it("restarts the sync window when the mailbox changes", async () => {
    const account = await createMailAccount(ALICE, accountInput);
    await state.db.insert(mailFolderStateTable).values([
      {
        accountId: account.id,
        role: "inbox",
        path: "INBOX",
        uidValidity: 5,
        lastSeenUid: 40,
      },
      { accountId: account.id, role: "trash", path: "Trash", uidValidity: 9 },
    ]);

    await updateMailAccount(ALICE, account.id, { syncIntervalMinutes: 15 });
    expect(await state.db.select().from(mailFolderStateTable)).toHaveLength(2);

    await updateMailAccount(ALICE, account.id, { host: "imap.other.example" });
    expect(await state.db.select().from(mailFolderStateTable)).toEqual([]);
  });

  it("logs preset accounts in with the address, whatever username is sent", async () => {
    const account = await createMailAccount(ALICE, {
      ...accountInput,
      username: "123456",
      password: " auth code\n",
    });
    expect(account.username).toBe("alice@qq.com");

    await updateMailAccount(ALICE, account.id, { username: "nickname" });
    let [row] = await state.db.select().from(mailAccountTable);
    expect(row?.username).toBe("alice@qq.com");

    await updateMailAccount(ALICE, account.id, {
      provider: "custom",
      username: "corp-login",
    });
    [row] = await state.db.select().from(mailAccountTable);
    expect(row?.username).toBe("corp-login");
  });

  it("repairs a preset account saved with a stray username on its next edit", async () => {
    const account = await createMailAccount(ALICE, accountInput);
    await state.db
      .update(mailAccountTable)
      .set({ username: "123456" })
      .where(eq(mailAccountTable.id, account.id));

    await updateMailAccount(ALICE, account.id, { label: "Fixed" });
    const [row] = await state.db.select().from(mailAccountTable);
    expect(row?.username).toBe("alice@qq.com");
  });

  it("lifts the rejected-login pause when the password changes", async () => {
    const account = await createMailAccount(ALICE, accountInput);
    await state.db
      .update(mailAccountTable)
      .set({ lastSyncStatus: "error", lastSyncErrorCode: "auth_failed" })
      .where(eq(mailAccountTable.id, account.id));

    await updateMailAccount(ALICE, account.id, { label: "Still broken" });
    let [row] = await state.db.select().from(mailAccountTable);
    expect(row?.lastSyncErrorCode).toBe("auth_failed");

    await updateMailAccount(ALICE, account.id, { password: "new-code" });
    [row] = await state.db.select().from(mailAccountTable);
    expect(row).toMatchObject({
      lastSyncStatus: null,
      lastSyncErrorCode: null,
    });
  });

  it("hides one user's accounts from another", async () => {
    const account = await createMailAccount(ALICE, accountInput);

    expect(await listMailAccounts(BOB)).toEqual([]);
    expect(await listMailAccounts(ALICE)).toHaveLength(1);
    await expectStatus(updateMailAccount(BOB, account.id, { label: "x" }), 404);
    await expectStatus(deleteMailAccount(BOB, account.id), 404);
    await expectStatus(syncMailNow(BOB, account.id), 404);
    await expectStatus(
      testMailConnection(BOB, {
        accountId: account.id,
        email: "alice@qq.com",
        provider: "qq",
        host: "imap.qq.com",
        port: 993,
        secure: true,
      }),
      404,
    );
    expect((await listMailAccounts(ALICE))[0]?.label).toBe("Work");
  });

  it("lists new accounts last and keeps a saved order per user", async () => {
    const work = await createMailAccount(ALICE, accountInput);
    const home = await createMailAccount(ALICE, {
      ...accountInput,
      label: "Home",
    });
    const bobs = await createMailAccount(BOB, {
      ...accountInput,
      label: "Bob",
    });
    const labels = async (userId: string) =>
      (await listMailAccounts(userId)).map((account) => account.label);
    expect(await labels(ALICE)).toEqual(["Work", "Home"]);

    const reordered = await reorderMailAccounts(ALICE, [home.id, work.id]);
    expect(reordered.map((account) => account.id)).toEqual([home.id, work.id]);
    await createMailAccount(ALICE, { ...accountInput, label: "Third" });
    expect(await labels(ALICE)).toEqual(["Home", "Work", "Third"]);
    expect(await labels(BOB)).toEqual(["Bob"]);

    const before = await labels(ALICE);
    const all = (await listMailAccounts(ALICE)).map((account) => account.id);
    for (const ids of [
      [home.id, work.id],
      [...all, bobs.id],
      [all[0], ...all.slice(0, -1)],
      [bobs.id],
    ] as string[][]) {
      await expectStatus(reorderMailAccounts(ALICE, ids), 400);
    }
    await expectStatus(reorderMailAccounts(BOB, [work.id]), 400);
    expect(await labels(ALICE)).toEqual(before);
    expect(await labels(BOB)).toEqual(["Bob"]);
  });

  it("counts unread INBOX mail per account in the list", async () => {
    const work = await createMailAccount(ALICE, accountInput);
    const home = await createMailAccount(ALICE, {
      ...accountInput,
      label: "Home",
    });
    const owner = (id: string) => ({ id, userId: ALICE });
    await storeMessage(owner(work.id), 1, record(1, "<w1@x>"));
    await storeMessage(owner(work.id), 1, record(2, "<w2@x>"));
    await storeMessage(owner(work.id), 1, record(3, "<w3@x>"), "trash");
    await storeMessage(owner(home.id), 1, record(1, "<h1@x>"));
    const [homeMessage] = await state.db
      .select()
      .from(mailMessageTable)
      .where(eq(mailMessageTable.accountId, home.id));
    if (!homeMessage) throw new Error("fixture missing");
    await setMailMessageRead(ALICE, homeMessage.id, true);

    const unread = (await listMailAccounts(ALICE)).map((account) => [
      account.label,
      account.inboxUnread,
    ]);
    expect(unread).toEqual([
      ["Work", 2],
      ["Home", 0],
    ]);
    expect(await getMailUnreadCount(ALICE)).toEqual({ count: 2 });
    expect(await listMailAccounts(BOB)).toEqual([]);
  });

  it("deletes the account's stored mail with it", async () => {
    const account = await createMailAccount(ALICE, accountInput);
    await storeMessage(
      { id: account.id, userId: ALICE },
      1,
      record(1, "<m1@x>"),
    );

    await deleteMailAccount(ALICE, account.id);

    expect(await state.db.select().from(mailMessageTable)).toEqual([]);
    expect(await state.db.select().from(mailAttachmentTable)).toEqual([]);
  });
});

describe("mail messages", () => {
  it("only ever shows a user their own mail", async () => {
    const account = await createMailAccount(ALICE, accountInput);
    await storeMessage(
      { id: account.id, userId: ALICE },
      1,
      record(1, "<m1@x>"),
    );
    const [message] = await state.db.select().from(mailMessageTable);
    const [attachment] = await state.db.select().from(mailAttachmentTable);
    if (!message || !attachment) throw new Error("fixture missing");

    const bobPage = await listMailMessages(BOB, {
      accountId: account.id,
      limit: 50,
      offset: 0,
    });
    expect(bobPage).toEqual({ items: [], nextOffset: null });
    await expectStatus(getMailMessage(BOB, message.id), 404);
    await expectStatus(setMailMessageRead(BOB, message.id, true), 404);
    await expectStatus(openMailAttachment(BOB, message.id, attachment.id), 404);
    expect(await getMailUnreadCount(BOB)).toEqual({ count: 0 });

    expect(await getMailUnreadCount(ALICE)).toEqual({ count: 1 });
    const detail = await getMailMessage(ALICE, message.id);
    expect(detail.attachments).toEqual([
      {
        id: attachment.id,
        filename: "a.pdf",
        contentType: "application/pdf",
        size: 10,
      },
    ]);
  });

  it("lists newest first in small pages without bodies", async () => {
    const account = await createMailAccount(ALICE, accountInput);
    for (const uid of [1, 2, 3]) {
      await storeMessage(
        { id: account.id, userId: ALICE },
        1,
        record(uid, null),
      );
    }

    const first = await listMailMessages(ALICE, { limit: 2, offset: 0 });
    expect(first.items.map((item) => item.subject)).toEqual([
      "Subject 3",
      "Subject 2",
    ]);
    expect(first.nextOffset).toBe(2);
    expect(first.items[0]).not.toHaveProperty("html");
    expect(first.items[0]).not.toHaveProperty("text");

    const second = await listMailMessages(ALICE, { limit: 2, offset: 2 });
    expect(second).toMatchObject({ nextOffset: null });
    expect(second.items).toHaveLength(1);
  });

  it("filters by unread state and escaped search text", async () => {
    const account = await createMailAccount(ALICE, accountInput);
    for (const uid of [1, 2]) {
      await storeMessage(
        { id: account.id, userId: ALICE },
        1,
        record(uid, null),
      );
    }
    const page = await listMailMessages(ALICE, { limit: 10, offset: 0 });
    const newest = page.items[0];
    if (!newest) throw new Error("fixture missing");
    await setMailMessageRead(ALICE, newest.id, true);

    const unread = await listMailMessages(ALICE, {
      unreadOnly: true,
      limit: 10,
      offset: 0,
    });
    expect(unread.items.map((item) => item.subject)).toEqual(["Subject 1"]);

    const search = (q: string) =>
      listMailMessages(ALICE, { q, limit: 10, offset: 0 });
    expect((await search("preview 2")).items).toHaveLength(1);
    expect((await search("%")).items).toHaveLength(0);
  });

  it("moves mail to new UIDs after a UIDVALIDITY reset instead of duplicating it", async () => {
    const account = await createMailAccount(ALICE, accountInput);
    const owner = { id: account.id, userId: ALICE };
    await storeMessage(owner, 1, record(7, "<same@x>"));
    const [original] = await state.db.select().from(mailMessageTable);
    if (!original) throw new Error("fixture missing");
    await setMailMessageRead(ALICE, original.id, true);

    await storeMessage(owner, 2, record(1, "<same@x>"));
    await storeMessage(owner, 2, record(1, "<same@x>"));

    const rows = await state.db.select().from(mailMessageTable);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      id: original.id,
      uid: 1,
      uidValidity: 2,
      isRead: true,
    });
    expect(await state.db.select().from(mailAttachmentTable)).toHaveLength(1);
  });
});

describe("phase 2 mail endpoints", () => {
  async function aliceMessage(folder: "inbox" | "trash" = "inbox") {
    const account = await createMailAccount(ALICE, accountInput);
    await storeMessage(
      { id: account.id, userId: ALICE },
      1,
      { ...record(1, "<m1@x>"), isFlagged: true },
      folder,
    );
    const [message] = await state.db.select().from(mailMessageTable);
    if (!message) throw new Error("fixture missing");
    return { account, message };
  }

  it("never acts on another user's messages", async () => {
    const { account, message } = await aliceMessage();

    for (const action of ["markRead", "star", "delete"] as const) {
      expect(await applyMailMessageAction(BOB, action, [message.id])).toEqual({
        outcomes: [],
        failedIds: [],
        skipped: 1,
      });
    }
    await expectStatus(setMailMessageRead(BOB, message.id, true), 404);
    await expectStatus(emptyMailTrash(BOB, account.id), 404);
    expect(await emptyMailTrash(BOB)).toMatchObject({ outcomes: [] });

    const [row] = await state.db.select().from(mailMessageTable);
    expect(row).toMatchObject({ isRead: false, folder: "inbox" });
  });

  it("counts views per user", async () => {
    await aliceMessage();

    expect(await getMailViewCounts(BOB)).toEqual({
      inboxUnread: 0,
      starred: 0,
      trash: 0,
    });
    expect(await getMailViewCounts(ALICE)).toEqual({
      inboxUnread: 1,
      starred: 1,
      trash: 0,
    });
    expect(
      (await listMailMessages(ALICE, { view: "starred", limit: 5, offset: 0 }))
        .items,
    ).toHaveLength(1);
    expect(
      (await listMailMessages(ALICE, { view: "trash", limit: 5, offset: 0 }))
        .items,
    ).toHaveLength(0);
  });

  it("keeps unread trash out of the inbox counts", async () => {
    await aliceMessage("trash");

    expect(await getMailUnreadCount(ALICE)).toEqual({ count: 0 });
    expect(await getMailViewCounts(ALICE)).toEqual({
      inboxUnread: 0,
      starred: 0,
      trash: 1,
    });
    expect(
      (await listMailMessages(ALICE, { limit: 5, offset: 0 })).items,
    ).toEqual([]);
  });

  it("keeps preferences and trusted senders per user", async () => {
    await updateMailSettings(ALICE, { autoLoadRemoteImages: true });
    expect(await getMailSettings(ALICE)).toEqual({
      autoLoadRemoteImages: true,
      syncReadOnOpen: true,
    });
    expect(await getMailSettings(BOB)).toEqual({
      autoLoadRemoteImages: false,
      syncReadOnOpen: true,
    });

    const sender = await addTrustedSender(ALICE, "News@Shop.Example");
    expect(sender.address).toBe("news@shop.example");
    expect(await addTrustedSender(ALICE, "news@shop.example")).toEqual(sender);
    expect(await listTrustedSenders(BOB)).toEqual([]);
    await expectStatus(removeTrustedSender(BOB, sender.id), 404);
    expect(await listTrustedSenders(ALICE)).toHaveLength(1);
    await removeTrustedSender(ALICE, sender.id);
    expect(await listTrustedSenders(ALICE)).toEqual([]);
    await updateMailSettings(ALICE, { autoLoadRemoteImages: false });
  });

  it("tells the client whether remote images may load", async () => {
    const { message } = await aliceMessage();
    expect((await getMailMessage(ALICE, message.id)).allowRemoteImages).toBe(
      false,
    );

    // Bob trusting the sender changes nothing for Alice.
    await addTrustedSender(BOB, "sender@example.com");
    expect((await getMailMessage(ALICE, message.id)).allowRemoteImages).toBe(
      false,
    );

    await addTrustedSender(ALICE, "SENDER@example.com");
    expect((await getMailMessage(ALICE, message.id)).allowRemoteImages).toBe(
      true,
    );
  });
});
