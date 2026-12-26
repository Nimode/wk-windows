/** The host shown in the list and matched against window titles. */
export function entryUrlHost(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const { hostname } = new URL(url);
    return hostname.replace(/^www\./, "") || null;
  } catch {
    return null;
  }
}
