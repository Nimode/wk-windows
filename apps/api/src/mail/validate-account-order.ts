/**
 * Why a requested account order cannot be applied, or null when it lists
 * every one of the user's accounts exactly once and nothing else.
 */
export function accountOrderProblem(
  requested: readonly string[],
  owned: readonly string[],
): string | null {
  const unique = new Set(requested);
  if (unique.size !== requested.length) return "Account ids repeat";
  const ownedSet = new Set(owned);
  if (requested.some((id) => !ownedSet.has(id))) {
    return "Unknown mail account id";
  }
  if (unique.size !== ownedSet.size) return "Every mail account must be listed";
  return null;
}
