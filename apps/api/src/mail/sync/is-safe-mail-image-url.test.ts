import { describe, expect, it } from "vite-plus/test";
import { sanitizeMailHtml } from "./sanitize-mail-html";
import { isSafeMailImageUrl } from "./is-safe-mail-image-url";

describe("isSafeMailImageUrl", () => {
  it.each([
    "https://cdn.example.com/a.png",
    "http://img.qq.com/a.gif",
    "data:image/png;base64,AAAA",
  ])("keeps %s", (url) => {
    expect(isSafeMailImageUrl(url)).toBe(true);
  });

  it.each([
    "/api/user/me",
    "a.png",
    "http://127.0.0.1:19337/api/x",
    "http://localhost/x.png",
    "http://2130706433/x.png",
    "http://192.168.1.1/x.png",
    "http://10.0.0.5/x.png",
    "http://[::1]/x.png",
    "http://[::ffff:127.0.0.1]/x.png",
    "ftp://example.com/x.png",
    "data:text/html,hi",
  ])("drops %s", (url) => {
    expect(isSafeMailImageUrl(url)).toBe(false);
  });
});

describe("sanitizeMailHtml image references", () => {
  it("drops local and relative image sources but keeps public ones", () => {
    const html = sanitizeMailHtml(
      [
        '<img src="https://cdn.example.com/ok.png">',
        '<img src="http://127.0.0.1:19337/api/logout">',
        '<img src="/api/user">',
        '<table background="http://localhost/bg.png"><tr><td>x</td></tr></table>',
      ].join(""),
    );

    expect(html).toContain("https://cdn.example.com/ok.png");
    expect(html).not.toContain("127.0.0.1");
    expect(html).not.toContain("/api/user");
    expect(html).not.toContain("localhost");
  });

  it("neutralises local url() in style attributes and style blocks", () => {
    const html = sanitizeMailHtml(
      [
        "<style>.a{background:url(http://127.0.0.1:19337/x)}.b{background:url('https://cdn.example.com/b.png')}</style>",
        "<div style=\"background-image:url('/api/x')\">x</div>",
      ].join(""),
    );

    expect(html).not.toContain("127.0.0.1");
    expect(html).not.toContain("/api/x");
    expect(html).toContain("https://cdn.example.com/b.png");
  });
});
