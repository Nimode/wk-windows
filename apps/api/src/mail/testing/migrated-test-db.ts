import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";

export const MIGRATIONS_FOLDER = path.resolve(
  import.meta.dirname,
  "../../../drizzle",
);

/** An in-memory PostgreSQL with every shipped migration applied. */
export async function createMigratedTestDb() {
  const client = new PGlite();
  const db = drizzle(client);
  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  return { client, db };
}

export type TestDb = ReturnType<typeof drizzle>;

/** Forwards to whichever test database is current, for `vi.mock`. */
export function databaseProxy(current: () => TestDb) {
  return new Proxy(
    {},
    {
      get(_target, property) {
        const db = current();
        const value = Reflect.get(db, property);
        return typeof value === "function" ? value.bind(db) : value;
      },
    },
  );
}
