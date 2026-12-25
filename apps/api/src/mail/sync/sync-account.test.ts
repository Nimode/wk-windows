import type { PGlite } from "@electric-sql/pglite";
import { asc, eq } from "drizzle-orm";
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
  folders: {} as Record<string, FakeFolder>,
  condstore: false,
  calls: [] as string[],
}));

vi.mock("../../database", async () => {
  const { databaseProxy } = await import("../testing/migrated-test-db");
  return { default: databaseProxy(() => state.db) };
});

vi.mock("../imap/create-imap-client", async () => {
  const { createFakeImapClient } = await import("../testing/fake-imap-client");
  return {
    withImapClient: async (
      _settings: unknown,
      work: (c: unknown) => unknown,
    ) => {
      const fake = createFakeImapClient({
        folders: state.folders,
        condstore: state.condstore,
      });
      try {
        return await work(fake.client);
      } finally {
        state.calls.push(...fake.calls);
      }
    },
  };
});

const { createMigratedTestDb } = await import("../testing/migrated-test-db");
const { fakeFolder } = await import("../testing/fake-imap-client");
const { createMailAccount } = await import("../controllers/create-account");
const { updateMailSettings } =
  await import("../controllers/update-mail-settings");
const { storeMessage } = await import("./store-message");
const { syncMailAccount } = await import("./sync-account");

const ALICE = "user_alice";
let client: PGlite;
const savedKey = process.env.NOTIFICATION_SECRET_ENCRYPTION_KEY;

async function setUpAccount() {
  const account = await createMailAccount(ALICE, {
    label: "QQ",
    email: "a@qq.com",
    provider: "qq",
    host: "imap.qq.com",
    port: 993,
    secure: true,
    password: "secret-code",
    enabled: true,
    syncIntervalMinutes: 5,
  });
  // As migrated from phase 1: INBOX position known, flags never synced.
  await state.db.insert(mailFolderStateTable).values({
    accountId: account.id,
    role: "inbox",
    path: "INBOX",
    uidValidity: 1,
    lastSeenUid: 3,
  });
  for (const uid of [1, 2, 3]) {
    await storeMessage({ id: account.id, userId: ALICE }, 1, {
      uid,
      messageId: `<${uid}@x>`,
      subject: `Subject ${uid}`,
      fromName: null,
      fromAddress: null,
      toAddresses: [],
      ccAddresses: [],
      sentAt: new Date(Date.UTC(2026, 2, uid)),
      snippet: "",
      html: null,
      htmlTruncated: false,
      text: null,
      textTruncated: false,
      oversized: false,
      attachments: [],
      // Read in WK before two-way sync existed.
      isRead: uid === 1,
    });
  }
  return account;
}

async function messages() {
  return state.db
    .select({
      folder: mailMessageTable.folder,
      uid: mailMessageTable.uid,
      isRead: mailMessageTable.isRead,
      isFlagged: mailMessageTable.isFlagged,
    })
    .from(mailMessageTable)
    .orderBy(asc(mailMessageTable.folder), asc(mailMessageTable.uid));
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
  state.calls = [];
  state.condstore = false;
  // Server: 2 was deleted elsewhere, 3 starred elsewhere, 4 is new; one
  // message sits in a Trash folder found by its QQ name.
  state.folders = {
    INBOX: fakeFolder(1, { 1: [], 3: ["\\Flagged", "\\Seen"], 4: ["\\Seen"] }),
    "Deleted Messages": fakeFolder(5, { 7: [] }),
  };
});

describe("syncMailAccount", () => {
  it("syncs INBOX and Trash both ways", async () => {
    const account = await setUpAccount();

    const outcome = await syncMailAccount(account.id);

    expect(outcome).toMatchObject({ status: "ok", stored: 2 });
    expect(await messages()).toEqual([
      // Read in WK earlier, so it was marked \Seen on the server first.
      { folder: "inbox", uid: 1, isRead: true, isFlagged: false },
      { folder: "inbox", uid: 3, isRead: true, isFlagged: true },
      { folder: "inbox", uid: 4, isRead: true, isFlagged: false },
      { folder: "trash", uid: 7, isRead: false, isFlagged: false },
    ]);
    expect(state.calls).toContain("STORE 1 +FLAGS \\Seen");
    expect(state.folders.INBOX?.messages.get(1)?.flags.has("\\Seen")).toBe(
      true,
    );

    const states = await state.db
      .select()
      .from(mailFolderStateTable)
      .where(eq(mailFolderStateTable.accountId, account.id))
      .orderBy(asc(mailFolderStateTable.role));
    expect(states).toMatchObject([
      { role: "inbox", path: "INBOX", uidValidity: 1, lastSeenUid: 4 },
      {
        role: "trash",
        path: "Deleted Messages",
        uidValidity: 5,
        lastSeenUid: 7,
      },
    ]);
    expect(states[0]?.flagsSyncedAt).toBeInstanceOf(Date);

    // The next run seeds nothing: flags were synced once.
    state.calls = [];
    await syncMailAccount(account.id);
    expect(state.calls.some((call) => call.startsWith("STORE"))).toBe(false);
  });

  it("does not push earlier local reads when sync-on-open is off", async () => {
    await updateMailSettings(ALICE, { syncReadOnOpen: false });
    const account = await setUpAccount();

    await syncMailAccount(account.id);

    expect(state.calls.some((call) => call.startsWith("STORE"))).toBe(false);
    expect((await messages())[0]).toMatchObject({ uid: 1, isRead: false });
  });

  it("fetches only changed flags with CONDSTORE", async () => {
    state.condstore = true;
    const account = await setUpAccount();
    await syncMailAccount(account.id);

    // Nothing changed: no flag fetch at all, only the presence check.
    state.calls = [];
    await syncMailAccount(account.id, { roles: ["inbox"] });
    expect(state.calls.filter((call) => call.startsWith("FETCH"))).toEqual([]);
    expect(state.calls).toContain("SEARCH UID 1,3:4");

    // Read on another device: only that change is fetched.
    const message = state.folders.INBOX?.messages.get(3);
    if (!message) throw new Error("fixture missing");
    message.flags.delete("\\Seen");
    message.modseq = 999;
    state.calls = [];
    await syncMailAccount(account.id, { roles: ["inbox"] });
    expect(state.calls.find((call) => call.startsWith("FETCH"))).toMatch(
      /^FETCH 1,3:4 CHANGEDSINCE \d+$/,
    );
    expect((await messages())[1]).toMatchObject({ uid: 3, isRead: false });
  });

  it("forgets a Trash folder that disappeared", async () => {
    const account = await setUpAccount();
    await syncMailAccount(account.id);
    delete state.folders["Deleted Messages"];

    await syncMailAccount(account.id);

    expect((await messages()).filter((row) => row.folder === "trash")).toEqual(
      [],
    );
    const roles = await state.db
      .select({ role: mailFolderStateTable.role })
      .from(mailFolderStateTable);
    expect(roles).toEqual([{ role: "inbox" }]);
  });
});
