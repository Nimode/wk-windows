import { createHash, randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import {
  getMailSecretKeyFilePath,
  isStandaloneDesktopMode,
} from "../standalone/paths";
import { resolveFileSecret } from "../utils/file-secret";

const MIN_KEY_LENGTH = 32;

let cachedKeyFile: { path: string; value: string } | undefined;

function readOrCreateKeyFile(filePath: string): string {
  if (cachedKeyFile?.path === filePath) return cachedKeyFile.value;

  let value = existsSync(filePath) ? readFileSync(filePath, "utf8").trim() : "";
  if (value.length < MIN_KEY_LENGTH) {
    value = randomBytes(32).toString("hex");
    writeFileSync(filePath, `${value}\n`, { encoding: "utf8", mode: 0o600 });
  }

  cachedKeyFile = { path: filePath, value };
  return value;
}

/**
 * The AES key for stored mail passwords. Server deployments share
 * NOTIFICATION_SECRET_ENCRYPTION_KEY with notification secrets. The desktop
 * sidecar sets no key, so it keeps a random one in its data directory.
 * Returns null when neither is available.
 */
export function resolveMailSecretKey(): Buffer | null {
  const configured = resolveFileSecret(
    "NOTIFICATION_SECRET_ENCRYPTION_KEY",
  )?.trim();
  const raw =
    configured ||
    (isStandaloneDesktopMode()
      ? readOrCreateKeyFile(getMailSecretKeyFilePath())
      : "");

  return raw ? createHash("sha256").update(raw).digest() : null;
}
