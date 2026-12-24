import type { mailAccountTable } from "../database/schema";
import type { MailErrorCode } from "./imap/describe-imap-error";
import type { MailProvider } from "./providers";
import { isRunning } from "./sync/sync-guard";

type MailAccountRow = typeof mailAccountTable.$inferSelect;

/**
 * The only shape an account leaves the API in. Fields are listed one by one
 * so the stored password can never be serialized by accident.
 */
export function serializeMailAccount(row: MailAccountRow) {
  return {
    id: row.id,
    label: row.label,
    email: row.email,
    provider: row.provider as MailProvider,
    host: row.host,
    port: row.port,
    secure: row.secure,
    username: row.username,
    hasPassword: row.password.length > 0,
    enabled: row.enabled,
    syncIntervalMinutes: row.syncIntervalMinutes,
    syncing: isRunning(row.id),
    lastSyncAt: row.lastSyncAt,
    lastSyncStatus: row.lastSyncStatus as "ok" | "error" | null,
    lastSyncErrorCode: row.lastSyncErrorCode as MailErrorCode | null,
    lastSyncError: row.lastSyncError,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export type SerializedMailAccount = ReturnType<typeof serializeMailAccount>;
