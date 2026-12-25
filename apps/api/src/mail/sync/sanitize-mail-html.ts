import sanitizeHtml from "sanitize-html";
import { stripUnsafeImageReferences } from "./is-safe-mail-image-url";

const LAYOUT_ATTRIBUTES = [
  "align",
  "valign",
  "width",
  "height",
  "bgcolor",
  "background",
  "border",
  "cellpadding",
  "cellspacing",
  "colspan",
  "rowspan",
  "dir",
  "lang",
  "title",
  "class",
  "style",
];

const OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    ...sanitizeHtml.defaults.allowedTags,
    "img",
    "font",
    "center",
    "span",
    "u",
    "s",
    "strike",
    "small",
    "big",
    "sub",
    "sup",
    "style",
  ],
  // <style> bodies cannot run script, and the client renders mail in a
  // sandboxed frame without scripts whose CSP blocks remote loads.
  allowVulnerableTags: true,
  // These tags are dropped together with their text content.
  nonTextTags: [
    "script",
    "noscript",
    "textarea",
    "option",
    "select",
    "button",
    "title",
    "head",
    "iframe",
    "object",
    "embed",
    "template",
    "svg",
    "math",
  ],
  allowedAttributes: {
    "*": LAYOUT_ATTRIBUTES,
    a: ["href", "name", "target", "rel"],
    img: ["src", "alt"],
    font: ["face", "size", "color"],
    table: ["summary"],
    col: ["span"],
    colgroup: ["span"],
    ol: ["start", "type"],
    li: ["value"],
  },
  allowedSchemes: ["http", "https", "mailto", "tel"],
  allowedSchemesByTag: { img: ["http", "https", "data"] },
  allowedSchemesAppliedToAttributes: ["href", "src", "background", "cite"],
  allowProtocolRelative: false,
  transformTags: {
    // A click must not navigate the mail frame; the sandbox blocks popups.
    a: sanitizeHtml.simpleTransform("a", {
      target: "_blank",
      rel: "noopener noreferrer",
    }),
  },
};

/** Removes scripts, handlers, forms, frames and unsafe URLs from mail HTML. */
export function sanitizeMailHtml(html: string): string {
  return stripUnsafeImageReferences(sanitizeHtml(html, OPTIONS));
}
