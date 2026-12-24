type DueCheckAccount = {
  enabled: boolean;
  lastSyncAt: Date | null;
  syncIntervalMinutes: number;
};

/** An enabled account is due once its interval has passed since the last run. */
export function isAccountDue(
  account: DueCheckAccount,
  now: Date,
  hasBacklog = false,
): boolean {
  if (!account.enabled) return false;
  if (hasBacklog || !account.lastSyncAt) return true;

  const intervalMs = Math.max(1, account.syncIntervalMinutes) * 60_000;
  return now.getTime() - account.lastSyncAt.getTime() >= intervalMs;
}
