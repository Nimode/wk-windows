/**
 * Which mailbox to show: the requested one if it still exists, else the one
 * viewed last if it still exists, else the first in the user's order.
 * Undefined only when there are no accounts.
 */
export function resolveMailAccountId(
  accounts: ReadonlyArray<{ id: string }>,
  requested: string | undefined,
  remembered: string | undefined,
): string | undefined {
  const exists = (id: string | undefined) =>
    id !== undefined && accounts.some((account) => account.id === id);
  if (exists(requested)) return requested;
  if (exists(remembered)) return remembered;
  return accounts[0]?.id;
}
