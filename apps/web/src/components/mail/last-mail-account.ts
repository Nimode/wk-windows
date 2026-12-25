/**
 * Browser-local record of the mailbox each user viewed last, so "Mail" in
 * the sidebar opens it again. Only a convenience: when it cannot be read the
 * first account opens instead.
 */
export function lastMailAccountStorageKey(userId: string) {
  // Encoded so no user id can reach into another key.
  return `wk:mail:last-account:${encodeURIComponent(userId)}`;
}

export function readLastMailAccount(userId: string | undefined) {
  if (!userId) return undefined;
  try {
    return localStorage.getItem(lastMailAccountStorageKey(userId)) ?? undefined;
  } catch {
    return undefined;
  }
}

export function writeLastMailAccount(userId: string | undefined, id: string) {
  if (!userId) return;
  try {
    localStorage.setItem(lastMailAccountStorageKey(userId), id);
  } catch {
    // A private window or blocked site data only costs the restore.
  }
}
