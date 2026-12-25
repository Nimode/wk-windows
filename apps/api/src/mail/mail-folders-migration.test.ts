import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { MIGRATIONS_FOLDER } from "./testing/migrated-test-db";

// Applies the migrations up to phase 1, stores phase-1 mail the way phase 1
// did, then applies the rest: the folder migration must keep that data.
const PHASE_ONE_LAST = "0082_mail_inbox";

let client: PGlite;
let phaseOneFolder: string;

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
  phaseOneFolder = await copyMigrationsUpTo(PHASE_ONE_LAST);
  client = new PGlite();
  const db = drizzle(client);
  await migrate(db, { migrationsFolder: phaseOneFolder });

  await client.exec(`
    INSERT INTO "user" (id, name, email) VALUES ('u1', 'Alice', 'a@example.com');
    INSERT INTO mail_account (id, user_id, label, email, provider, host, port, username, password, uid_validity, last_seen_uid)
    VALUES
      ('acc_synced', 'u1', 'QQ', 'a@qq.com', 'qq', 'imap.qq.com', 993, 'a@qq.com', 'mail:v1:x', 4000000000, 812),
      ('acc_new', 'u1', '163', 'a@163.com', '163', 'imap.163.com', 993, 'a@163.com', 'mail:v1:y', NULL, NULL);
    INSERT INTO mail_message (id, account_id, user_id, uid, uid_validity, subject, sent_at, is_read)
    VALUES
      ('m1', 'acc_synced', 'u1', 811, 4000000000, 'Read', now(), true),
      ('m2', 'acc_synced', 'u1', 812, 4000000000, 'Unread', now(), false);
    INSERT INTO mail_attachment (id, mail_message_id, filename, content_type, part_id)
    VALUES ('a1', 'm1', 'a.pdf', 'application/pdf', '2');
  `);

  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
}, 120_000);

afterAll(async () => {
  await client?.close();
  if (phaseOneFolder) {
    await fs.rm(phaseOneFolder, { recursive: true, force: true });
  }
});

describe("mail folders migration", () => {
  it("keeps phase-1 mail as INBOX mail with its read state", async () => {
    const { rows } = await client.query(
      "SELECT id, folder, uid, uid_validity, is_read, is_flagged FROM mail_message ORDER BY id",
    );
    expect(rows).toEqual([
      {
        id: "m1",
        folder: "inbox",
        uid: 811,
        uid_validity: 4000000000,
        is_read: true,
        is_flagged: false,
      },
      {
        id: "m2",
        folder: "inbox",
        uid: 812,
        uid_validity: 4000000000,
        is_read: false,
        is_flagged: false,
      },
    ]);
    const attachments = await client.query("SELECT id FROM mail_attachment");
    expect(attachments.rows).toEqual([{ id: "a1" }]);
  });

  it("moves each account's sync position into its INBOX folder state", async () => {
    const { rows } = await client.query(
      "SELECT account_id, role, path, uid_validity, last_seen_uid, highest_modseq, flags_synced_at FROM mail_folder_state",
    );
    expect(rows).toEqual([
      {
        account_id: "acc_synced",
        role: "inbox",
        path: "INBOX",
        uid_validity: 4000000000,
        last_seen_uid: 812,
        highest_modseq: null,
        flags_synced_at: null,
      },
    ]);

    const columns = await client.query(
      "SELECT column_name FROM information_schema.columns WHERE table_name = 'mail_account' AND column_name IN ('uid_validity', 'last_seen_uid')",
    );
    expect(columns.rows).toEqual([]);
  });

  it("lets the same UID exist once per folder", async () => {
    await client.exec(`
      INSERT INTO mail_message (id, account_id, user_id, folder, uid, uid_validity, sent_at)
      VALUES ('t1', 'acc_synced', 'u1', 'trash', 811, 4000000000, now());
    `);
    await expect(
      client.exec(`
        INSERT INTO mail_message (id, account_id, user_id, folder, uid, uid_validity, sent_at)
        VALUES ('t2', 'acc_synced', 'u1', 'trash', 811, 4000000000, now());
      `),
    ).rejects.toThrow();
  });
});
