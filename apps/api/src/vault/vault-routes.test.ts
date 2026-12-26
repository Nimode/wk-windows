import { Hono } from "hono";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { vaultEntryTable, vaultUserKeyTable } from "../database/schema";
import type { TestDb } from "../mail/testing/migrated-test-db";

// The vault router end to end over an in-memory PostgreSQL, with a stand-in
// for the auth middleware that sets the session or API key.
const state = vi.hoisted(() => ({ db: undefined as unknown as TestDb }));

vi.mock("../database", async () => {
  const { databaseProxy } = await import("../mail/testing/migrated-test-db");
  const schema = await import("../database/schema");
  return { default: databaseProxy(() => state.db), schema };
});

const { createMigratedTestDb } =
  await import("../mail/testing/migrated-test-db");
const { default: vault } = await import("./index");

const CT = "v1.AAAAAAAAAAAAAAAA.c2VjcmV0LWNpcGhlcnRleHQ=";
const keyBody = {
  kdf: "pbkdf2-sha256",
  iterations: 600_000,
  salt: "AAAAAAAAAAAAAAAAAAAAAA==",
  wrappedKeyPassword: CT,
  wrappedKeyRecovery: CT,
  keyCheck: CT,
};

const app = new Hono();
app.use("*", async (c, next) => {
  const userId = c.req.header("x-user");
  if (userId) {
    c.set("userId" as never, userId as never);
    c.set("user" as never, { id: userId, role: "user" } as never);
    c.set("session" as never, { id: `s_${userId}` } as never);
  }
  if (c.req.header("x-api-key")) {
    c.set(
      "apiKey" as never,
      { id: "k1", userId, enabled: true, permissions: null } as never,
    );
  }
  await next();
});
app.route("/vault", vault);

function call(
  method: string,
  path: string,
  { user, body, apiKey }: { user?: string; body?: unknown; apiKey?: boolean },
) {
  const headers: Record<string, string> = {};
  if (user) headers["x-user"] = user;
  if (apiKey) headers["x-api-key"] = "1";
  if (body !== undefined) headers["content-type"] = "application/json";
  return app.request(path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

const entry = (overrides: Record<string, unknown> = {}) => ({
  workspaceId: "w1",
  name: "GitHub",
  category: "website",
  username: "alice@example.com",
  url: "https://github.com/login",
  tags: ["dev"],
  secret: CT,
  ...overrides,
});

let close: () => Promise<void>;

beforeAll(async () => {
  const { client, db } = await createMigratedTestDb();
  state.db = db;
  close = () => client.close();
  await client.exec(`
    INSERT INTO "user" (id, name, email) VALUES
      ('alice', 'Alice', 'a@example.com'),
      ('bob', 'Bob', 'b@example.com'),
      ('eve', 'Eve', 'e@example.com');
    INSERT INTO workspace (id, name, slug, created_at) VALUES
      ('w1', 'Shared', 'shared', now()),
      ('w2', 'Other', 'other', now());
    INSERT INTO workspace_member (id, workspace_id, user_id, role, joined_at) VALUES
      ('wm1', 'w1', 'alice', 'owner', now()),
      ('wm2', 'w1', 'bob', 'member', now()),
      ('wm3', 'w2', 'eve', 'owner', now());
    INSERT INTO project (id, workspace_id, slug, name) VALUES
      ('p1', 'w1', 'P1', 'Shared project'),
      ('p2', 'w2', 'P2', 'Other project');
  `);
}, 120_000);

afterAll(async () => {
  await close?.();
});

beforeEach(async () => {
  await state.db.delete(vaultEntryTable);
  await state.db.delete(vaultUserKeyTable);
});

describe("vault routes", () => {
  it("rejects API keys and missing sessions on every route", async () => {
    const routes: Array<[string, string, unknown?]> = [
      ["GET", "/vault/key"],
      ["POST", "/vault/key", keyBody],
      ["PATCH", "/vault/key", { wrappedKeyPassword: CT }],
      ["GET", "/vault/entries?workspaceId=w1"],
      ["POST", "/vault/entries", entry()],
      ["GET", "/vault/entries/x"],
      ["PATCH", "/vault/entries/x", { name: "n" }],
      ["DELETE", "/vault/entries/x"],
    ];
    for (const [method, path, body] of routes) {
      const withKey = await call(method, path, {
        user: "alice",
        apiKey: true,
        body,
      });
      expect(withKey.status, `${method} ${path} with API key`).toBe(403);
      const anonymous = await call(method, path, { body });
      expect(anonymous.status, `${method} ${path} anonymous`).toBe(403);
    }
    expect(await state.db.select().from(vaultUserKeyTable)).toEqual([]);
  });

  it("sets up the key once and replaces wrapped keys together", async () => {
    const empty = await call("GET", "/vault/key", { user: "alice" });
    expect(await empty.json()).toEqual({ configured: false, key: null });

    expect(
      (await call("POST", "/vault/key", { user: "alice", body: keyBody }))
        .status,
    ).toBe(200);
    expect(
      (await call("POST", "/vault/key", { user: "alice", body: keyBody }))
        .status,
    ).toBe(409);

    const newKey = "v1.BBBBBBBBBBBBBBBB.bmV3";
    const patched = await call("PATCH", "/vault/key", {
      user: "alice",
      body: { wrappedKeyPassword: newKey },
    });
    expect(patched.status).toBe(200);
    const state1 = await patched.json();
    expect(state1.key).toMatchObject({
      wrappedKeyPassword: newKey,
      wrappedKeyRecovery: CT,
    });

    // A new salt without both wrapped keys would strand the other one.
    const badSalt = await call("PATCH", "/vault/key", {
      user: "alice",
      body: { salt: "BBBBBBBBBBBBBBBBBBBBBB==", wrappedKeyPassword: newKey },
    });
    expect(badSalt.status).toBe(400);

    // Bob has no vault of his own and cannot touch Alice's.
    expect(
      (
        await call("PATCH", "/vault/key", {
          user: "bob",
          body: { wrappedKeyPassword: newKey },
        })
      ).status,
    ).toBe(404);
    const bobs = await call("GET", "/vault/key", { user: "bob" });
    expect((await bobs.json()).configured).toBe(false);
  });

  it("rejects plaintext or oversized key material", async () => {
    for (const body of [
      { ...keyBody, wrappedKeyPassword: "hunter2" },
      { ...keyBody, iterations: 1000 },
      { ...keyBody, kdf: "md5" },
    ]) {
      expect(
        (await call("POST", "/vault/key", { user: "alice", body })).status,
      ).toBe(400);
    }
  });

  it("keeps entries to their creator, even inside a shared workspace", async () => {
    const created = await call("POST", "/vault/entries", {
      user: "alice",
      body: entry({ projectId: "p1" }),
    });
    expect(created.status).toBe(200);
    const { id } = await created.json();

    const bobList = await call("GET", "/vault/entries?workspaceId=w1", {
      user: "bob",
    });
    expect(bobList.status).toBe(200);
    expect((await bobList.json()).items).toEqual([]);
    for (const [method, body] of [
      ["GET", undefined],
      ["PATCH", { name: "hijack" }],
      ["DELETE", undefined],
    ] as const) {
      expect(
        (await call(method, `/vault/entries/${id}`, { user: "bob", body }))
          .status,
      ).toBe(404);
    }

    // Eve is not a member of the workspace at all.
    expect(
      (await call("GET", "/vault/entries?workspaceId=w1", { user: "eve" }))
        .status,
    ).toBe(404);
    expect(
      (await call("POST", "/vault/entries", { user: "eve", body: entry() }))
        .status,
    ).toBe(404);

    const mine = await call("GET", `/vault/entries/${id}`, { user: "alice" });
    expect(await mine.json()).toMatchObject({ id, secret: CT, name: "GitHub" });
  });

  it("lists without secrets and filters by search, category, tag and project", async () => {
    await call("POST", "/vault/entries", {
      user: "alice",
      body: entry({ projectId: "p1" }),
    });
    await call("POST", "/vault/entries", {
      user: "alice",
      body: entry({
        name: "Prod DB",
        category: "database",
        username: "postgres",
        url: null,
        tags: ["ops", "OPS"],
      }),
    });

    const all = await (
      await call("GET", "/vault/entries?workspaceId=w1", { user: "alice" })
    ).json();
    expect(all.items.map((item: { name: string }) => item.name)).toEqual([
      "GitHub",
      "Prod DB",
    ]);
    for (const item of all.items) {
      expect(item).not.toHaveProperty("secret");
      expect(JSON.stringify(item)).not.toContain(CT);
    }
    expect(all.items[1].tags).toEqual(["ops"]);

    const names = async (query: string) =>
      (
        await (
          await call("GET", `/vault/entries?workspaceId=w1&${query}`, {
            user: "alice",
          })
        ).json()
      ).items.map((item: { name: string }) => item.name);
    expect(await names("q=postgres")).toEqual(["Prod DB"]);
    expect(await names("q=github.com")).toEqual(["GitHub"]);
    expect(await names("q=%25")).toEqual([]);
    expect(await names("category=database")).toEqual(["Prod DB"]);
    expect(await names("tag=dev")).toEqual(["GitHub"]);
    expect(await names("projectId=p1")).toEqual(["GitHub"]);
  });

  it("validates URLs, sizes, ciphertext and projects", async () => {
    const tooBig = `v1.AAAAAAAAAAAAAAAA.${"A".repeat(70_000)}`;
    for (const body of [
      entry({ url: "javascript:alert(1)" }),
      entry({ url: "https://user:pw@example.com" }),
      entry({ name: "x".repeat(201) }),
      entry({ category: "c".repeat(41) }),
      entry({ username: "u".repeat(321) }),
      entry({ tags: Array.from({ length: 11 }, (_, i) => `t${i}`) }),
      entry({ tags: ["t".repeat(41)] }),
      entry({ secret: "plaintext password" }),
      entry({ secret: tooBig }),
    ]) {
      const response = await call("POST", "/vault/entries", {
        user: "alice",
        body,
      });
      expect(response.status, JSON.stringify(body).slice(0, 80)).toBe(400);
    }
    const otherProject = await call("POST", "/vault/entries", {
      user: "alice",
      body: entry({ projectId: "p2" }),
    });
    expect(otherProject.status).toBe(400);
    expect(await state.db.select().from(vaultEntryTable)).toEqual([]);
  });

  it("updates and deletes the creator's entry", async () => {
    const { id } = await (
      await call("POST", "/vault/entries", { user: "alice", body: entry() })
    ).json();
    const updated = await call("PATCH", `/vault/entries/${id}`, {
      user: "alice",
      body: { name: "GitHub work", autoTypeSubmit: true, url: null },
    });
    expect(await updated.json()).toMatchObject({
      name: "GitHub work",
      autoTypeSubmit: true,
      url: null,
      secret: CT,
    });
    const deleted = await call("DELETE", `/vault/entries/${id}`, {
      user: "alice",
    });
    expect(await deleted.json()).toEqual({ deleted: 1 });
    expect(
      (await call("GET", `/vault/entries/${id}`, { user: "alice" })).status,
    ).toBe(404);
  });
});
