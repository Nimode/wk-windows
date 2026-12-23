import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import {
  getAuthSecretFilePath,
  isStandaloneDesktopMode,
} from "../standalone/paths";
import { resolveFileSecret } from "./file-secret";

export const MIN_AUTH_SECRET_LENGTH = 32;

function getOrCreateStandaloneSecret(): string {
  const secretPath = getAuthSecretFilePath();
  if (existsSync(secretPath)) {
    const existing = readFileSync(secretPath, "utf8").trim();
    if (existing.length >= MIN_AUTH_SECRET_LENGTH) {
      process.env.AUTH_SECRET = existing;
      return existing;
    }
  }

  const generated = randomBytes(32).toString("hex");
  writeFileSync(secretPath, `${generated}\n`, { encoding: "utf8", mode: 0o600 });
  process.env.AUTH_SECRET = generated;
  return generated;
}

export function resolveAuthSecret(
  raw = resolveFileSecret("AUTH_SECRET"),
): string {
  let secret = raw?.trim() ?? "";
  if (!secret && isStandaloneDesktopMode()) {
    secret = getOrCreateStandaloneSecret();
  }
  if (!secret) {
    throw new Error(
      "AUTH_SECRET is not set. Generate one with: openssl rand -hex 32",
    );
  }
  if (secret.length < MIN_AUTH_SECRET_LENGTH) {
    throw new Error(
      "AUTH_SECRET is less than 32 characters, please generate a new one.",
    );
  }
  return secret;
}
