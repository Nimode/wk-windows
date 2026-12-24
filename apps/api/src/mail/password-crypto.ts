import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { ApiError } from "../errors/api-error";
import { resolveMailSecretKey } from "./secret-key";

const PREFIX = "mail:v1:";
const ALGORITHM = "aes-256-gcm";
const IV_BYTES = 12;

function requireKey(): Buffer {
  const key = resolveMailSecretKey();
  if (!key) {
    throw new ApiError(500, {
      message:
        "NOTIFICATION_SECRET_ENCRYPTION_KEY is required to store mail account passwords",
      code: "MAIL_SECRET_KEY_MISSING",
    });
  }
  return key;
}

export function encryptMailPassword(plain: string): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, requireKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(plain, "utf8"),
    cipher.final(),
  ]);

  return `${PREFIX}${[iv, cipher.getAuthTag(), encrypted]
    .map((part) => part.toString("base64url"))
    .join(".")}`;
}

export function decryptMailPassword(stored: string): string {
  const [iv, authTag, encrypted] = stored.startsWith(PREFIX)
    ? stored.slice(PREFIX.length).split(".")
    : [];
  const key = requireKey();

  try {
    if (!iv || !authTag || !encrypted) throw new Error("malformed");
    const decipher = createDecipheriv(
      ALGORITHM,
      key,
      Buffer.from(iv, "base64url"),
    );
    decipher.setAuthTag(Buffer.from(authTag, "base64url"));
    return Buffer.concat([
      decipher.update(Buffer.from(encrypted, "base64url")),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    throw new ApiError(500, {
      message: "The stored mail password could not be decrypted",
      code: "MAIL_PASSWORD_UNREADABLE",
    });
  }
}
