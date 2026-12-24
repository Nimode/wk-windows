import { describe, expect, it } from "vite-plus/test";
import { sanitizeMailHtml } from "./sanitize-mail-html";

describe("sanitizeMailHtml", () => {
  it("strips scripts, event handlers and javascript: URLs", () => {
    const result = sanitizeMailHtml(
      [
        '<p onclick="alert(1)">Hi</p>',
        "<script>alert('x')</script>",
        '<img src="x" onerror="alert(2)">',
        '<a href="javascript:alert(3)">click</a>',
        '<a href="JaVaScRiPt:alert(4)">again</a>',
        '<img src="javascript:alert(5)">',
      ].join(""),
    );

    expect(result).not.toMatch(/script/i);
    expect(result).not.toMatch(/onclick|onerror/i);
    expect(result).not.toMatch(/alert/);
    expect(result).toContain("<p>Hi</p>");
  });

  it("removes forms, frames, objects and meta refresh", () => {
    const result = sanitizeMailHtml(
      [
        '<meta http-equiv="refresh" content="0;url=https://evil.example">',
        '<form action="https://evil.example"><input name="p"><button>Go</button></form>',
        '<iframe src="https://evil.example">frame text</iframe>',
        '<object data="x.swf"></object><embed src="x.swf">',
        '<base href="https://evil.example/">',
        "<svg><script>alert(1)</script></svg>",
        "<p>kept</p>",
      ].join(""),
    );

    expect(result).not.toMatch(
      /meta|refresh|form|input|iframe|object|embed|base|svg/i,
    );
    expect(result).not.toContain("frame text");
    expect(result).not.toContain("Go");
    expect(result).toContain("<p>kept</p>");
  });

  it("keeps mail layout, inline styles and safe images", () => {
    const result = sanitizeMailHtml(
      '<table width="600" cellpadding="0"><tr><td style="color:red" bgcolor="#fff">' +
        '<img src="https://cdn.example/a.png" alt="logo">' +
        '<img src="data:image/png;base64,AAAA" alt="inline">' +
        "</td></tr></table><style>p{color:blue}</style>",
    );

    expect(result).toContain('width="600"');
    expect(result).toContain('style="color:red"');
    expect(result).toContain('src="https://cdn.example/a.png"');
    expect(result).toContain('src="data:image/png;base64,AAAA"');
    expect(result).toContain("<style>p{color:blue}</style>");
  });

  it("opens links outside the mail frame", () => {
    const result = sanitizeMailHtml('<a href="https://kaneo.app">site</a>');

    expect(result).toBe(
      '<a href="https://kaneo.app" target="_blank" rel="noopener noreferrer">site</a>',
    );
  });

  it("drops data: URLs from links and protocol-relative sources", () => {
    const result = sanitizeMailHtml(
      '<a href="data:text/html,<script>alert(1)</script>">x</a><img src="//evil.example/t.gif">',
    );

    expect(result).not.toContain("data:");
    expect(result).not.toContain("evil.example");
  });
});
