import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";
import { decryptMailPassword, encryptMailPassword } from "./password-crypto";

const ENV_KEYS = [
  "NOTIFICATION_SECRET_ENCRYPTION_KEY",
  "NOTIFICATION_SECRET_ENCRYPTION_KEY_FILE",
  "DATABASE_URL",
  "WK_CLOUD_MODE",
  "WK_DATA_DIR",
] as const;

describe("mail password encryption", () => {
  const saved: Partial<Record<(typeof ENV_KEYS)[number], string>> = {};
  let dataDir: string;

  beforeEach(() => {
    for (const key of ENV_KEYS) {
      saved[key] = process.env[key];
      delete process.env[key];
    }
    dataDir = mkdtempSync(path.join(tmpdir(), "wk-mail-key-"));
    process.env.WK_DATA_DIR = dataDir;
  });

  afterEach(() => {
    for (const key of ENV_KEYS) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
    rmSync(dataDir, { recursive: true, force: true });
  });

  it("round-trips without keeping the plain text", () => {
    process.env.NOTIFICATION_SECRET_ENCRYPTION_KEY = "server-key";
    const stored = encryptMailPassword("授权码-abc");

    expect(stored.startsWith("mail:v1:")).toBe(true);
    expect(stored).not.toContain("授权码-abc");
    expect(encryptMailPassword("授权码-abc")).not.toBe(stored);
    expect(decryptMailPassword(stored)).toBe("授权码-abc");
  });

  it("creates and reuses a key file in desktop mode", () => {
    const stored = encryptMailPassword("secret");
    const keyFile = path.join(dataDir, "mail-secret.key");

    expect(readFileSync(keyFile, "utf8").trim()).toHaveLength(64);
    expect(decryptMailPassword(stored)).toBe("secret");
  });

  it("refuses to store passwords on a server without a key", () => {
    process.env.DATABASE_URL = "postgres://localhost/kaneo";

    expect(() => encryptMailPassword("secret")).toThrow(
      /NOTIFICATION_SECRET_ENCRYPTION_KEY/,
    );
  });

  it("rejects tampered or foreign ciphertext", () => {
    process.env.NOTIFICATION_SECRET_ENCRYPTION_KEY = "server-key";
    const stored = encryptMailPassword("secret");
    process.env.NOTIFICATION_SECRET_ENCRYPTION_KEY = "another-key";

    expect(() => decryptMailPassword(stored)).toThrow(/could not be decrypted/);
    expect(() => decryptMailPassword("plain")).toThrow(
      /could not be decrypted/,
    );
  });
});
