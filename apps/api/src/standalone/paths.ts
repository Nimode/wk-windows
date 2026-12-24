import { existsSync, mkdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

function ensureDir(dirPath: string): string {
  if (!existsSync(dirPath)) {
    mkdirSync(dirPath, { recursive: true });
  }
  return dirPath;
}

function getModuleDir(): string {
  try {
    return path.dirname(fileURLToPath(import.meta.url));
  } catch {
    return process.cwd();
  }
}

export function isStandaloneDesktopMode(): boolean {
  return process.env.WK_CLOUD_MODE !== "true" && !process.env.DATABASE_URL;
}

export function getStandaloneDataDir(): string {
  const configured = process.env.WK_DATA_DIR?.trim();
  if (configured) {
    return ensureDir(path.resolve(configured));
  }

  if (process.platform === "win32") {
    const appData =
      process.env.APPDATA?.trim() ||
      path.join(os.homedir(), "AppData", "Roaming");
    return ensureDir(path.join(appData, "WK"));
  }

  return ensureDir(path.join(os.homedir(), ".wk-desktop"));
}

export function getPgDataDir(): string {
  return ensureDir(path.join(getStandaloneDataDir(), "pgdata"));
}

export function getAttachmentsDir(): string {
  return ensureDir(path.join(getStandaloneDataDir(), "attachments"));
}

export function getBackupsDir(): string {
  return ensureDir(path.join(getStandaloneDataDir(), "backups"));
}

export function getOpenedAssetsDir(): string {
  return ensureDir(path.join(getStandaloneDataDir(), "opened"));
}

export function getAuthSecretFilePath(): string {
  return path.join(getStandaloneDataDir(), "auth-secret.key");
}

export function getMailSecretKeyFilePath(): string {
  return path.join(getStandaloneDataDir(), "mail-secret.key");
}

function findExistingDir(candidates: Array<string | undefined>): string | null {
  for (const candidate of candidates) {
    const trimmed = candidate?.trim();
    if (!trimmed) continue;
    const resolved = path.resolve(trimmed);
    if (existsSync(resolved)) {
      return resolved;
    }
  }
  return null;
}

export function getMigrationsDir(): string {
  const execDir = path.dirname(process.execPath);
  const moduleDir = getModuleDir();

  const found = findExistingDir([
    process.env.WK_MIGRATIONS_DIR,
    path.join(execDir, "resources", "drizzle"),
    path.join(execDir, "..", "resources", "drizzle"),
    path.resolve(moduleDir, "../../drizzle"),
    path.resolve(process.cwd(), "apps/api/drizzle"),
    path.resolve(process.cwd(), "drizzle"),
  ]);

  if (!found) {
    throw new Error("Unable to locate WK database migrations directory.");
  }

  return found;
}

export function getWebDistDir(): string | null {
  const execDir = path.dirname(process.execPath);
  const moduleDir = getModuleDir();

  return findExistingDir([
    process.env.WK_WEB_DIST_DIR,
    path.join(execDir, "resources", "web-dist"),
    path.join(execDir, "..", "resources", "web-dist"),
    path.resolve(moduleDir, "../../../web/dist"),
    path.resolve(process.cwd(), "apps/web/dist"),
  ]);
}

export function getPgliteAssetsDir(): string | null {
  const execDir = path.dirname(process.execPath);
  const moduleDir = getModuleDir();

  const candidates = [
    process.env.WK_PGLITE_ASSETS_DIR,
    path.join(execDir, "resources", "pglite"),
    path.join(execDir, "..", "resources", "pglite"),
    path.resolve(moduleDir, "../../node_modules/@electric-sql/pglite/dist"),
    path.resolve(moduleDir, "../../../../node_modules/@electric-sql/pglite/dist"),
    path.resolve(process.cwd(), "node_modules/@electric-sql/pglite/dist"),
    path.resolve(process.cwd(), "apps/api/node_modules/@electric-sql/pglite/dist"),
  ];

  for (const candidate of candidates) {
    const trimmed = candidate?.trim();
    if (!trimmed) continue;
    const resolved = path.resolve(trimmed);
    if (
      existsSync(path.join(resolved, "pglite.wasm")) &&
      existsSync(path.join(resolved, "initdb.wasm")) &&
      existsSync(path.join(resolved, "pglite.data"))
    ) {
      return resolved;
    }
  }

  return null;
}
