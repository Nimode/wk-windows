/** Lower-cased, trimmed address, or null when it is not one. */
export function normalizeSenderAddress(
  address: string | null | undefined,
): string | null {
  const normalized = address?.trim().toLowerCase() ?? "";
  if (normalized.length > 254) return null;
  return /^[^\s@]+@[^\s@]+$/.test(normalized) ? normalized : null;
}
