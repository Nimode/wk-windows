import { sql } from "drizzle-orm";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { quickNoteTable } from "../../database/schema";
import {
  createMigratedTestDb,
  type TestDb,
} from "../../mail/testing/migrated-test-db";

// Runs against an in-memory PostgreSQL with every shipped migration applied.
const state = vi.hoisted(() => ({ db: undefined as unknown as TestDb }));

vi.mock("../../database", async () => {
  const { databaseProxy } = await import("../../mail/testing/migrated-test-db");
  return { default: databaseProxy(() => state.db) };
});

const { createQuickNote } = await import("./create-quick-note");
const { listQuickNotes } = await import("./list-quick-notes");
const { updateQuickNote } = await import("./update-quick-note");
const { deleteQuickNote } = await import("./delete-quick-note");
const { clearDoneQuickNotes } = await import("./clear-done-quick-notes");
const { getQuickNote } = await import("./get-quick-note");

const ALICE = "alice";
const BOB = "bob";
const page = { status: "open" as const, limit: 50, offset: 0 };
let close: () => Promise<void>;

beforeAll(async () => {
  const { client, db } = await createMigratedTestDb();
  state.db = db;
  close = () => client.close();
  await client.exec(`
    INSERT INTO "user" (id, name, email) VALUES
      ('alice', 'Alice', 'a@example.com'),
      ('bob', 'Bob', 'b@example.com');
    INSERT INTO workspace (id, name, slug, created_at) VALUES
      ('w_alice', 'Alice WS', 'alice-ws', now()),
      ('w_bob', 'Bob WS', 'bob-ws', now());
    INSERT INTO workspace_member (id, workspace_id, user_id, role, joined_at) VALUES
      ('wm1', 'w_alice', 'alice', 'owner', now()),
      ('wm2', 'w_bob', 'bob', 'owner', now());
    INSERT INTO project (id, workspace_id, slug, name) VALUES
      ('p_alice', 'w_alice', 'AL', 'Alice project'),
      ('p_bob', 'w_bob', 'BO', 'Bob project');
    INSERT INTO task (id, project_id, title) VALUES
      ('t_alice', 'p_alice', 'Alice task'),
      ('t_bob', 'p_bob', 'Bob task');
    INSERT INTO mail_account (id, user_id, label, email, provider, host, port, username, password) VALUES
      ('acc_alice', 'alice', 'Work', 'a@qq.com', 'qq', 'imap.qq.com', 993, 'a@qq.com', 'mail:v1:x'),
      ('acc_bob', 'bob', 'Bob', 'b@qq.com', 'qq', 'imap.qq.com', 993, 'b@qq.com', 'mail:v1:x');
    INSERT INTO mail_message (id, account_id, user_id, uid, uid_validity, sent_at, subject, from_name, from_address) VALUES
      ('m_alice', 'acc_alice', 'alice', 1, 1, now(), 'Invoice', 'Billing', 'bill@example.com'),
      ('m_bob', 'acc_bob', 'bob', 1, 1, now(), 'Secret', 'Spy', 'spy@example.com');
  `);
}, 120_000);

afterAll(async () => {
  await close?.();
});

beforeEach(async () => {
  await state.db.delete(quickNoteTable);
});

describe("quick notes", () => {
  it("creates, lists newest first and trims the text", async () => {
    const first = await createQuickNote(ALICE, { content: "first" });
    await new Promise((resolve) => setTimeout(resolve, 5));
    const second = await createQuickNote(ALICE, { content: "second\nline" });

    expect(first).toMatchObject({
      content: "first",
      isDone: false,
      doneAt: null,
      convertedTask: null,
      sourceMail: null,
    });
    const { items, nextOffset } = await listQuickNotes(ALICE, page);
    expect(items.map((note) => note.id)).toEqual([second.id, first.id]);
    expect(nextOffset).toBeNull();
  });

  it("pages through the list", async () => {
    for (const content of ["a", "b", "c"]) {
      await createQuickNote(ALICE, { content });
    }
    const one = await listQuickNotes(ALICE, { ...page, limit: 2 });
    expect(one.items).toHaveLength(2);
    expect(one.nextOffset).toBe(2);
    const two = await listQuickNotes(ALICE, { ...page, limit: 2, offset: 2 });
    expect(two.items).toHaveLength(1);
    expect(two.nextOffset).toBeNull();
  });

  it("keeps every user to their own notes", async () => {
    const mine = await createQuickNote(ALICE, { content: "mine" });
    await createQuickNote(BOB, { content: "bob's" });

    expect(
      (await listQuickNotes(ALICE, page)).items.map((n) => n.content),
    ).toEqual(["mine"]);
    await expect(getQuickNote(BOB, mine.id)).rejects.toMatchObject({
      status: 404,
    });
    await expect(
      updateQuickNote(BOB, mine.id, { content: "hijack" }),
    ).rejects.toMatchObject({ status: 404 });
    await expect(deleteQuickNote(BOB, mine.id)).rejects.toMatchObject({
      status: 404,
    });
    expect((await getQuickNote(ALICE, mine.id)).content).toBe("mine");
  });

  it("completes, restores and keeps the first completion time", async () => {
    const note = await createQuickNote(ALICE, { content: "todo" });
    const done = await updateQuickNote(ALICE, note.id, { isDone: true });
    expect(done.isDone).toBe(true);
    expect(done.doneAt).toBeInstanceOf(Date);

    const again = await updateQuickNote(ALICE, note.id, {
      isDone: true,
      content: "edited",
    });
    expect(again.doneAt?.getTime()).toBe(done.doneAt?.getTime());
    expect(again.content).toBe("edited");
    expect((await listQuickNotes(ALICE, page)).items).toHaveLength(0);
    expect(
      (await listQuickNotes(ALICE, { ...page, status: "done" })).items,
    ).toHaveLength(1);

    const restored = await updateQuickNote(ALICE, note.id, { isDone: false });
    expect(restored).toMatchObject({ isDone: false, doneAt: null });
  });

  it("clears only the user's completed notes", async () => {
    const open = await createQuickNote(ALICE, { content: "open" });
    const done = await createQuickNote(ALICE, { content: "done" });
    await updateQuickNote(ALICE, done.id, { isDone: true });
    const bobs = await createQuickNote(BOB, { content: "bob done" });
    await updateQuickNote(BOB, bobs.id, { isDone: true });

    expect(await clearDoneQuickNotes(ALICE)).toEqual({ deleted: 1 });
    expect((await listQuickNotes(ALICE, page)).items.map((n) => n.id)).toEqual([
      open.id,
    ]);
    expect(
      (await listQuickNotes(BOB, { ...page, status: "done" })).items,
    ).toHaveLength(1);
  });

  it("deletes one note", async () => {
    const note = await createQuickNote(ALICE, { content: "bye" });
    expect(await deleteQuickNote(ALICE, note.id)).toEqual({ deleted: 1 });
    await expect(deleteQuickNote(ALICE, note.id)).rejects.toMatchObject({
      status: 404,
    });
  });
});

describe("converted task link", () => {
  it("links a task the user can read and shows where it lives", async () => {
    const note = await createQuickNote(ALICE, { content: "task me" });
    const linked = await updateQuickNote(ALICE, note.id, {
      isDone: true,
      convertedTaskId: "t_alice",
    });
    expect(linked.convertedTaskId).toBe("t_alice");
    expect(linked.convertedTask).toEqual({
      id: "t_alice",
      title: "Alice task",
      projectId: "p_alice",
      workspaceId: "w_alice",
    });

    const unlinked = await updateQuickNote(ALICE, note.id, {
      convertedTaskId: null,
    });
    expect(unlinked.convertedTask).toBeNull();
  });

  it("rejects a task in another workspace or one that does not exist", async () => {
    const note = await createQuickNote(ALICE, { content: "task me" });
    for (const taskId of ["t_bob", "missing"]) {
      await expect(
        updateQuickNote(ALICE, note.id, { convertedTaskId: taskId }),
      ).rejects.toMatchObject({
        status: 400,
        code: "QUICK_NOTE_TASK_UNAVAILABLE",
      });
    }
    expect((await getQuickNote(ALICE, note.id)).convertedTaskId).toBeNull();
  });

  it("keeps the note when the task is deleted", async () => {
    await state.db.execute(
      sql`INSERT INTO task (id, project_id, title, number) VALUES ('t_temp', 'p_alice', 'Temp', 2)`,
    );
    const note = await createQuickNote(ALICE, { content: "temp" });
    await updateQuickNote(ALICE, note.id, { convertedTaskId: "t_temp" });
    await state.db.execute(sql`DELETE FROM task WHERE id = 't_temp'`);

    const after = await getQuickNote(ALICE, note.id);
    expect(after).toMatchObject({ convertedTaskId: null, convertedTask: null });
  });
});

describe("notes from mail", () => {
  it("links the user's own mail message", async () => {
    const note = await createQuickNote(ALICE, {
      content: "邮件：Invoice\n发件人：x@example.com",
      sourceMailMessageId: "m_alice",
    });
    expect(note.sourceMail).toEqual({
      id: "m_alice",
      accountId: "acc_alice",
      subject: "Invoice",
      fromName: "Billing",
      fromAddress: "bill@example.com",
    });
  });

  it("refuses another user's or an unknown message", async () => {
    for (const id of ["m_bob", "missing"]) {
      await expect(
        createQuickNote(ALICE, { content: "steal", sourceMailMessageId: id }),
      ).rejects.toMatchObject({ status: 404, code: "MAIL_MESSAGE_NOT_FOUND" });
    }
    expect((await listQuickNotes(ALICE, page)).items).toHaveLength(0);
  });

  it("keeps the note when the mail is deleted", async () => {
    await state.db.execute(
      sql`INSERT INTO mail_message (id, account_id, user_id, uid, uid_validity, sent_at) VALUES ('m_temp', 'acc_alice', 'alice', 2, 1, now())`,
    );
    const note = await createQuickNote(ALICE, {
      content: "from mail",
      sourceMailMessageId: "m_temp",
    });
    await state.db.execute(sql`DELETE FROM mail_message WHERE id = 'm_temp'`);
    expect((await getQuickNote(ALICE, note.id)).sourceMail).toBeNull();
  });
});
