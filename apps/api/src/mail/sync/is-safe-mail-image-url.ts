// Mail is shown in a same-origin frame of the local app. With remote images
// allowed, an image URL pointing at this machine or the local network would
// make the app send requests there (with its cookies, for its own origin).
// Only absolute public http(s) URLs and inline data: images are kept.

function isPrivateIpv4(host: string): boolean {
  const parts = host.split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part))) {
    return false;
  }
  const [a, b] = parts as [number, number, number, number];
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168)
  );
}

function isLocalHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost")) return true;
  if (isPrivateIpv4(host)) return true;
  if (host.includes(":")) {
    // IPv6: loopback, unspecified, unique-local, link-local, mapped IPv4.
    if (host === "::1" || host === "::") return true;
    if (/^f[cd]/.test(host) || /^fe[89ab]/.test(host)) return true;
    const mapped = host.match(/^::ffff:(.+)$/);
    if (mapped?.[1]) {
      return mapped[1].includes(".") ? isPrivateIpv4(mapped[1]) : true;
    }
  }
  return false;
}

export function isSafeMailImageUrl(raw: string): boolean {
  const value = raw.trim();
  if (/^data:image\//i.test(value)) return true;
  let url: URL;
  try {
    // No base: relative URLs throw and are dropped.
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return false;
  return !isLocalHost(url.hostname);
}

const QUOTE = `(&quot;|&#39;|&#x27;|["']?)`;
const CSS_URL = new RegExp(`url\\(\\s*${QUOTE}(.*?)\\1\\s*\\)`, "gi");
const IMAGE_ATTRIBUTE = /\s(src|background)="([^"]*)"/gi;

function decodeAttribute(value: string): string {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

/**
 * Runs on sanitized HTML: drops `src`/`background` attributes and CSS
 * `url(...)` references (in style attributes and <style> blocks) that are
 * not safe images. sanitize-html writes attributes double-quoted and escaped.
 */
export function stripUnsafeImageReferences(html: string): string {
  return html
    .replace(IMAGE_ATTRIBUTE, (match, _name: string, value: string) =>
      isSafeMailImageUrl(decodeAttribute(value)) ? match : "",
    )
    .replace(CSS_URL, (match, _quote: string, target: string) =>
      isSafeMailImageUrl(decodeAttribute(target)) ? match : "none",
    );
}
