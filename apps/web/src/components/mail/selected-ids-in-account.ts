/**
 * The selected ids that belong to this account's listed messages, so a
 * batch action can never reach another mailbox.
 */
export function selectedIdsInAccount(
  messages: ReadonlyArray<{ id: string; accountId: string }>,
  selectedIds: readonly string[],
  accountId: string,
): string[] {
  const inAccount = new Set(
    messages
      .filter((message) => message.accountId === accountId)
      .map((message) => message.id),
  );
  return selectedIds.filter((id) => inAccount.has(id));
}
