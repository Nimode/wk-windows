import { getPgDataDir } from "../standalone/paths";
import { resolveFileSecret } from "../utils/file-secret";
import { resolveDatabasePoolMax } from "./pool-config";

type DatabaseConfigSource =
  | "DATABASE_URL"
  | "POSTGRES_ENV"
  | "PGLITE_EMBEDDED";

export type ResolvedDatabaseConfig = {
  driver: "postgres" | "pglite";
  connectionString: string;
  dataDir?: string;
  source: DatabaseConfigSource;
  host: string;
  port: number;
  database: string;
  username: string;
  poolMax: number;
  logConfig: {
    driver: "postgres" | "pglite";
    source: DatabaseConfigSource;
    host: string;
    port: number;
    database: string;
    username: string;
    poolMax: number;
  };
};

function getDerivationSignal(): boolean {
  return Boolean(
    process.env.POSTGRES_PASSWORD ||
      process.env.POSTGRES_PASSWORD_FILE ||
      process.env.POSTGRES_HOST ||
      process.env.POSTGRES_PORT,
  );
}

function toResolvedPostgresConfig(
  connectionString: string,
  source: "DATABASE_URL" | "POSTGRES_ENV",
): ResolvedDatabaseConfig {
  const url = new URL(connectionString);

  const logConfig = {
    driver: "postgres" as const,
    source,
    host: url.hostname,
    port: Number(url.port || 5432),
    database: url.pathname.replace(/^\//, ""),
    username: decodeURIComponent(url.username),
    poolMax: resolveDatabasePoolMax(),
  };

  return {
    connectionString,
    ...logConfig,
    logConfig,
  };
}

export function resolveDatabaseConfig(): ResolvedDatabaseConfig {
  if (process.env.DATABASE_URL?.trim()) {
    return toResolvedPostgresConfig(
      process.env.DATABASE_URL.trim(),
      "DATABASE_URL",
    );
  }

  if (getDerivationSignal()) {
    const rawPassword = resolveFileSecret("POSTGRES_PASSWORD");
    if (!rawPassword) {
      throw new Error(
        "POSTGRES_PASSWORD must be set when deriving DATABASE_URL from POSTGRES_* variables",
      );
    }

    const username = process.env.POSTGRES_USER || "kaneo";
    const password = encodeURIComponent(rawPassword);
    const host = process.env.POSTGRES_HOST || "postgres";
    const port = process.env.POSTGRES_PORT || "5432";
    const database = process.env.POSTGRES_DB || "kaneo";

    return toResolvedPostgresConfig(
      `postgresql://${encodeURIComponent(username)}:${password}@${host}:${port}/${database}`,
      "POSTGRES_ENV",
    );
  }

  const dataDir = getPgDataDir();
  const logConfig = {
    driver: "pglite" as const,
    source: "PGLITE_EMBEDDED" as const,
    host: "local",
    port: 0,
    database: "wk_local",
    username: "local",
    poolMax: 4,
  };

  return {
    connectionString: `pglite://${dataDir}`,
    dataDir,
    ...logConfig,
    logConfig,
  };
}

export function resolveDatabaseConnectionString(): string {
  return resolveDatabaseConfig().connectionString;
}
