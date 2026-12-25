/** Compacts UIDs into an IMAP sequence set, e.g. [1, 2, 3, 7] -> "1:3,7". */
export function toUidSet(uids: readonly number[]): string {
  const sorted = [...new Set(uids)]
    .filter((uid) => Number.isInteger(uid) && uid > 0)
    .sort((a, b) => a - b);
  const parts: string[] = [];
  let start = sorted[0];
  let previous = start;

  for (const uid of sorted.slice(1)) {
    if (previous !== undefined && uid === previous + 1) {
      previous = uid;
      continue;
    }
    parts.push(start === previous ? `${start}` : `${start}:${previous}`);
    start = uid;
    previous = uid;
  }
  if (start !== undefined) {
    parts.push(start === previous ? `${start}` : `${start}:${previous}`);
  }
  return parts.join(",");
}
