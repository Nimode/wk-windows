// Accounts whose last run hit the per-run cap. In memory only: after a
// restart they simply wait for their normal interval.
const backlog = new Set<string>();

export function setSyncBacklog(accountId: string, pending: boolean): void {
  if (pending) backlog.add(accountId);
  else backlog.delete(accountId);
}

export function hasSyncBacklog(accountId: string): boolean {
  return backlog.has(accountId);
}
