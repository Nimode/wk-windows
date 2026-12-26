/**
 * Entry URLs are opened in a browser and typed into windows, so only plain
 * http(s) addresses are kept. Credentials in the URL would sit in plaintext.
 */
export function isAllowedEntryUrl(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  return (
    (url.protocol === "http:" || url.protocol === "https:") &&
    !url.username &&
    !url.password &&
    url.hostname.length > 0
  );
}
