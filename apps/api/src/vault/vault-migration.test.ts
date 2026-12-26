import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { MIGRATIONS_FOLDER } from "../mail/testing/migrated-test-db";

// An install with users, workspaces, projects and quick notes gains the vault
// tables without touching them, and the foreign keys behave as designed.
const BEFORE_VAULT = "0085_quick_notes";

let client: PGlite;
let olderFolder: string;

async function copyMigrationsUpTo(tag: string) {
  const target = await fs.mkdtemp(path.join(os.tmpdir(), "vault-migrations-"));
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
  olderFolder = await copyMigrationsUpTo(BEFORE_VAULT);
  client = new PGlite();
  const db = drizzle(client);
  await migrate(db, { migrationsFolder: olderFolder });

  await client.exec(`
    INSERT INTO "user" (id, name, email) VALUES ('u1', 'Alice', 'a@example.com');
    INSERT INTO workspace (id, name, slug, created_at) VALUES ('w1', 'WS', 'ws', now());
    INSERT INTO project (id, workspace_id, slug, name) VALUES ('p1', 'w1', 'P', 'Project');
    INSERT INTO quick_note (id, user_id, content) VALUES ('n1', 'u1', 'keep me');
  `);

  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
}, 120_000);

afterAll(async () => {
  await client?.close();
  if (olderFolder) {
    await fs.rm(olderFolder, { recursive: true, force: true });
  }
});

describe("vault migration", () => {
  it("leaves existing data alone and starts empty", async () => {
    const notes = await client.query("SELECT id, content FROM quick_note");
    expect(notes.rows).toEqual([{ id: "n1", content: "keep me" }]);
    const entries = await client.query(
      "SELECT count(*)::int AS n FROM vault_entry",
    );
    expect(entries.rows).toEqual([{ n: 0 }]);
    const keys = await client.query(
      "SELECT count(*)::int AS n FROM vault_user_key",
    );
    expect(keys.rows).toEqual([{ n: 0 }]);
  });

  it("fills defaults, unlinks deleted projects and cascades users and workspaces", async () => {
    await client.exec(`
      INSERT INTO vault_user_key (user_id, kdf, iterations, salt, wrapped_key_password, wrapped_key_recovery, key_check)
      VALUES ('u1', 'pbkdf2-sha256', 600000, 's', 'v1.a.b', 'v1.a.b', 'v1.a.b');
      INSERT INTO vault_entry (id, workspace_id, created_by, project_id, name, secret)
      VALUES ('e1', 'w1', 'u1', 'p1', 'Entry', 'v1.a.b');
    `);
    const fresh = await client.query<{
      category: string;
      username: string;
      tags: string[];
      auto_type_submit: boolean;
    }>(
      "SELECT category, username, tags, auto_type_submit FROM vault_entry WHERE id = 'e1'",
    );
    expect(fresh.rows[0]).toEqual({
      category: "other",
      username: "",
      tags: [],
      auto_type_submit: false,
    });

    await client.exec("DELETE FROM project WHERE id = 'p1'");
    const unlinked = await client.query(
      "SELECT project_id FROM vault_entry WHERE id = 'e1'",
    );
    expect(unlinked.rows).toEqual([{ project_id: null }]);

    await client.exec("DELETE FROM workspace WHERE id = 'w1'");
    const afterWorkspace = await client.query(
      "SELECT count(*)::int AS n FROM vault_entry",
    );
    expect(afterWorkspace.rows).toEqual([{ n: 0 }]);

    await client.exec(`DELETE FROM "user" WHERE id = 'u1'`);
    const afterUser = await client.query(
      "SELECT count(*)::int AS n FROM vault_user_key",
    );
    expect(afterUser.rows).toEqual([{ n: 0 }]);
  });
});
