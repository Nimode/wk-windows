import { MAIL_SNIPPET_LENGTH } from "../limits";

/** A one-line preview of the plain-text body for message lists. */
export function buildSnippet(text: string | null | undefined): string {
  if (!text) return "";

  const flat = text
    .slice(0, MAIL_SNIPPET_LENGTH * 20)
    .replace(/\[(?:cid|image):[^\]]*\]/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  const chars = Array.from(flat);

  return chars.length > MAIL_SNIPPET_LENGTH
    ? `${chars.slice(0, MAIL_SNIPPET_LENGTH).join("").trimEnd()}…`
    : flat;
}
