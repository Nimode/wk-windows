type DueCheckAccount = {
  enabled: boolean;
  lastSyncAt: Date | null;
  syncIntervalMinutes: number;
  lastSyncErrorCode?: string | null;
};

// Retrying a rejected login on every interval cannot succeed and makes
// providers like QQ lock the mailbox for "login frequency". Automatic syncs
// wait until the user edits the account or syncs it by hand.
const LOGIN_REJECTED_CODES: ReadonlySet<string> = new Set([
  "auth_failed",
  "unsafe_login",
  "credentials_unreadable",
]);

export function isLoginRejected(code: string | null | undefined): boolean {
  return code != null && LOGIN_REJECTED_CODES.has(code);
}

/** An enabled account is due once its interval has passed since the last run. */
export function isAccountDue(
  account: DueCheckAccount,
  now: Date,
  hasBacklog = false,
): boolean {
  if (!account.enabled) return false;
  if (isLoginRejected(account.lastSyncErrorCode)) return false;
  if (hasBacklog || !account.lastSyncAt) return true;

  const intervalMs = Math.max(1, account.syncIntervalMinutes) * 60_000;
  return now.getTime() - account.lastSyncAt.getTime() >= intervalMs;
}
