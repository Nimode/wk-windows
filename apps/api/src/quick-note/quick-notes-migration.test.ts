import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { MIGRATIONS_FOLDER } from "../mail/testing/migrated-test-db";

// An install that already has users, tasks and mail gains the table without
// touching them, and its links behave as designed.
const BEFORE_QUICK_NOTES = "0084_mail_account_sort_order";

let client: PGlite;
let olderFolder: string;

async function copyMigrationsUpTo(tag: string) {
  const target = await fs.mkdtemp(path.join(os.tmpdir(), "note-migrations-"));
  await fs.cp(MIGRATIONS_FOLDER, target, { recursive: true });
  const journalPath = path.join(target, "meta", "_journal.json");
  const journal = JSON.parse(await fs.readFile(journalPath, "utf8")) as {
    entries: Array<{ tag: string }>;
  };
  const last = journal.entries.findIndex((entry) => entry.tag === tag);
  if (last < 0) throw new Error(`Migration ${tag} not found`);
  journal.entries = journal.entries.slice(0, last + 1);
  await fs.writeFile(journalPath, JSON.stringify(journal));
  return target;
}

beforeAll(async () => {
  olderFolder = await copyMigrationsUpTo(BEFORE_QUICK_NOTES);
  client = new PGlite();
  const db = drizzle(client);
  await migrate(db, { migrationsFolder: olderFolder });

  await client.exec(`
    INSERT INTO "user" (id, name, email) VALUES ('u1', 'Alice', 'a@example.com');
    INSERT INTO workspace (id, name, slug, created_at) VALUES ('w1', 'WS', 'ws', now());
    INSERT INTO project (id, workspace_id, slug, name) VALUES ('p1', 'w1', 'P', 'Project');
    INSERT INTO task (id, project_id, title) VALUES ('t1', 'p1', 'Existing task');
    INSERT INTO mail_account (id, user_id, label, email, provider, host, port, username, password)
    VALUES ('acc', 'u1', 'Work', 'a@qq.com', 'qq', 'imap.qq.com', 993, 'a@qq.com', 'mail:v1:x');
    INSERT INTO mail_message (id, account_id, user_id, uid, uid_validity, sent_at)
    VALUES ('m1', 'acc', 'u1', 1, 1, now());
  `);

  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
}, 120_000);

afterAll(async () => {
  await client?.close();
  if (olderFolder) {
    await fs.rm(olderFolder, { recursive: true, force: true });
  }
});

describe("quick note migration", () => {
  it("leaves existing data alone and starts with no notes", async () => {
    const tasks = await client.query("SELECT id, title FROM task");
    expect(tasks.rows).toEqual([{ id: "t1", title: "Existing task" }]);
    const notes = await client.query(
      "SELECT count(*)::int AS n FROM quick_note",
    );
    expect(notes.rows).toEqual([{ n: 0 }]);
  });

  it("fills defaults and unlinks deleted tasks and mail", async () => {
    await client.exec(`
      INSERT INTO quick_note (id, user_id, content, converted_task_id, source_mail_message_id)
      VALUES ('n1', 'u1', 'note', 't1', 'm1');
    `);
    const fresh = await client.query<{
      is_done: boolean;
      done_at: Date | null;
      created_at: Date;
    }>("SELECT is_done, done_at, created_at FROM quick_note WHERE id = 'n1'");
    expect(fresh.rows[0]).toMatchObject({ is_done: false, done_at: null });
    expect(fresh.rows[0]?.created_at).toBeInstanceOf(Date);

    await client.exec(
      "DELETE FROM task WHERE id = 't1'; DELETE FROM mail_message WHERE id = 'm1';",
    );
    const unlinked = await client.query(
      "SELECT converted_task_id, source_mail_message_id FROM quick_note WHERE id = 'n1'",
    );
    expect(unlinked.rows).toEqual([
      { converted_task_id: null, source_mail_message_id: null },
    ]);

    await client.exec(`DELETE FROM "user" WHERE id = 'u1';`);
    const gone = await client.query(
      "SELECT count(*)::int AS n FROM quick_note",
    );
    expect(gone.rows).toEqual([{ n: 0 }]);
  });
});
