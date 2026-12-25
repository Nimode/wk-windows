/** IMAP flags are case-insensitive: "\\Seen" matches "\\SEEN". */
export function hasFlag(
  flags: Iterable<string> | undefined,
  flag: string,
): boolean {
  const wanted = flag.toLowerCase();
  for (const value of flags ?? []) {
    if (value.toLowerCase() === wanted) return true;
  }
  return false;
}
