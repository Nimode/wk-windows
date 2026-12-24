import { MAIL_BODY_MAX_BYTES } from "../limits";
import { sanitizeMailHtml } from "./sanitize-mail-html";
import { truncateUtf8 } from "./truncate-utf8";

export type PreparedBodies = {
  html: string | null;
  htmlTruncated: boolean;
  text: string | null;
  textTruncated: boolean;
};

/**
 * Caps each body and sanitizes the HTML. The raw HTML is cut before
 * sanitizing so the sanitizer never sees more than the cap, and the result
 * is cut again in case escaping made it longer.
 */
export function prepareBodies(
  html: string | false | undefined,
  text: string | undefined,
  maxBytes = MAIL_BODY_MAX_BYTES,
): PreparedBodies {
  let preparedHtml: string | null = null;
  let htmlTruncated = false;

  if (html) {
    const raw = truncateUtf8(html, maxBytes);
    const clean = truncateUtf8(sanitizeMailHtml(raw.value), maxBytes);
    preparedHtml = clean.value.trim() ? clean.value : null;
    htmlTruncated = raw.truncated || clean.truncated;
  }

  const cappedText = text ? truncateUtf8(text, maxBytes) : null;

  return {
    html: preparedHtml,
    htmlTruncated,
    text: cappedText?.value || null,
    textTruncated: cappedText?.truncated ?? false,
  };
}
