import { entryUrlHost } from "../entries/entry-url-host";

type RankableEntry = { id: string; name: string; url: string | null };

const SEPARATORS = /[\s\-_.,:;|/\\()[\]{}<>@'"“”‘’·•—–]+/;

function hostScore(url: string | null, title: string) {
  const host = entryUrlHost(url);
  if (!host) return 0;
  if (title.includes(host)) return 100;
  // "github.com" also matches a title that only says "GitHub".
  const labels = host.split(".").slice(0, -1);
  return labels.some((label) => label.length >= 3 && title.includes(label))
    ? 60
    : 0;
}

function nameScore(name: string, title: string) {
  const lower = name.toLocaleLowerCase().trim();
  if (!lower) return 0;
  if (title.includes(lower)) return 50;
  const tokens = lower.split(SEPARATORS).filter((token) => token.length >= 2);
  const hits = tokens.filter((token) => title.includes(token)).length;
  return Math.min(hits * 20, 40);
}

/** How well an entry fits the window the user wants to type into. */
export function scoreEntryForTitle(entry: RankableEntry, title: string) {
  const lowerTitle = title.toLocaleLowerCase();
  return hostScore(entry.url, lowerTitle) + nameScore(entry.name, lowerTitle);
}

/**
 * Every entry, best matches first, so the user can still pick one the title
 * does not mention. Ties keep the name order.
 */
export function rankEntriesForTitle<T extends RankableEntry>(
  entries: T[],
  title: string,
): Array<T & { score: number }> {
  return entries
    .map((entry) => ({ ...entry, score: scoreEntryForTitle(entry, title) }))
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
    );
}
