const BASE_STYLE = [
  ":root{color-scheme:light}",
  "html,body{margin:0;background:#fff}",
  // The parent sizes the frame to the content; only wide content scrolls.
  "html{overflow-y:hidden}",
  "body{padding:16px;font:14px/1.55 system-ui,-apple-system,'Segoe UI','Microsoft YaHei',sans-serif;color:#1f2328;overflow-wrap:anywhere}",
  "img{max-width:100%;height:auto}",
  "table{max-width:100%}",
  "pre{white-space:pre-wrap}",
  "a{color:#0969da}",
].join("");

/**
 * The document for the mail frame. The HTML is already sanitized by the API;
 * this CSP is the second line: nothing remote loads except, when allowed,
 * http and https images. The frame is sandboxed without scripts by the caller.
 */
export function buildMailSrcdoc(html: string, allowRemoteImages: boolean) {
  const csp = [
    "default-src 'none'",
    `img-src data:${allowRemoteImages ? " https: http:" : ""}`,
    "style-src 'unsafe-inline'",
    "font-src data:",
    "base-uri 'none'",
    "form-action 'none'",
  ].join("; ");

  return [
    "<!doctype html><html><head>",
    '<meta charset="utf-8">',
    `<meta http-equiv="Content-Security-Policy" content="${csp}">`,
    '<meta name="referrer" content="no-referrer">',
    // Links open "elsewhere", which the sandbox (no popups) turns into no-ops.
    '<base target="_blank">',
    `<style>${BASE_STYLE}</style>`,
    "</head><body>",
    html,
    "</body></html>",
  ].join("");
}

const REMOTE_REFERENCE =
  /(?:src|background)\s*=\s*["']?\s*https?:|url\(\s*["']?\s*https?:/i;

/** Whether showing remote images would change anything for this mail. */
export function hasRemoteImages(html: string): boolean {
  return REMOTE_REFERENCE.test(html);
}
