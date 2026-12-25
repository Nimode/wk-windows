import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { MIGRATIONS_FOLDER } from "./testing/migrated-test-db";

// Accounts stored before the sort order existed must keep the order they
// were listed in then: per user, by creation time and then id.
const BEFORE_SORT_ORDER = "0083_mail_folders";

let client: PGlite;
let olderFolder: string;

async function copyMigrationsUpTo(tag: string) {
  const target = await fs.mkdtemp(path.join(os.tmpdir(), "mail-migrations-"));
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
  olderFolder = await copyMigrationsUpTo(BEFORE_SORT_ORDER);
  client = new PGlite();
  const db = drizzle(client);
  await migrate(db, { migrationsFolder: olderFolder });

  await client.exec(`
    INSERT INTO "user" (id, name, email) VALUES
      ('u1', 'Alice', 'a@example.com'),
      ('u2', 'Bob', 'b@example.com');
    INSERT INTO mail_account (id, user_id, label, email, provider, host, port, username, password, created_at)
    VALUES
      ('acc_c', 'u1', 'Third', 'c@qq.com', 'qq', 'imap.qq.com', 993, 'c@qq.com', 'mail:v1:x', '2026-03-03'),
      ('acc_a', 'u1', 'First', 'a@qq.com', 'qq', 'imap.qq.com', 993, 'a@qq.com', 'mail:v1:x', '2026-03-01'),
      ('acc_b2', 'u1', 'Second (tie, later id)', 'b2@qq.com', 'qq', 'imap.qq.com', 993, 'b2@qq.com', 'mail:v1:x', '2026-03-02'),
      ('acc_b1', 'u1', 'Second (tie, earlier id)', 'b1@qq.com', 'qq', 'imap.qq.com', 993, 'b1@qq.com', 'mail:v1:x', '2026-03-02'),
      ('acc_bob', 'u2', 'Bob', 'bob@qq.com', 'qq', 'imap.qq.com', 993, 'bob@qq.com', 'mail:v1:x', '2026-03-05');
  `);

  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
}, 120_000);

afterAll(async () => {
  await client?.close();
  if (olderFolder) {
    await fs.rm(olderFolder, { recursive: true, force: true });
  }
});

describe("mail account sort order migration", () => {
  it("numbers each user's accounts in their old creation order", async () => {
    const { rows } = await client.query(
      "SELECT id, user_id, sort_order FROM mail_account ORDER BY user_id, sort_order",
    );
    expect(rows).toEqual([
      { id: "acc_a", user_id: "u1", sort_order: 0 },
      { id: "acc_b1", user_id: "u1", sort_order: 1 },
      { id: "acc_b2", user_id: "u1", sort_order: 2 },
      { id: "acc_c", user_id: "u1", sort_order: 3 },
      { id: "acc_bob", user_id: "u2", sort_order: 0 },
    ]);
  });

  it("gives accounts inserted without an order the default 0", async () => {
    await client.exec(`
      INSERT INTO mail_account (id, user_id, label, email, provider, host, port, username, password)
      VALUES ('acc_new', 'u2', 'New', 'n@qq.com', 'qq', 'imap.qq.com', 993, 'n@qq.com', 'mail:v1:x');
    `);
    const { rows } = await client.query(
      "SELECT sort_order FROM mail_account WHERE id = 'acc_new'",
    );
    expect(rows).toEqual([{ sort_order: 0 }]);
  });
});
