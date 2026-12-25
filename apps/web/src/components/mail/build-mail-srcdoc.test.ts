import { describe, expect, it } from "vite-plus/test";
import { buildMailSrcdoc, hasRemoteImages } from "./build-mail-srcdoc";

function cspOf(document: string) {
  return document.match(/Content-Security-Policy" content="([^"]+)"/)?.[1];
}

describe("buildMailSrcdoc", () => {
  it("blocks every remote resource and script by default", () => {
    const csp = cspOf(buildMailSrcdoc("<p>Hi</p>", false));

    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("img-src data:;");
    expect(csp).not.toContain("https:");
    expect(csp).not.toContain("script-src");
  });

  it("allows http and https images only when asked", () => {
    const csp = cspOf(buildMailSrcdoc("<p>Hi</p>", true));

    expect(csp).toContain("img-src data: https: http:;");
    expect(csp).toContain("default-src 'none'");
    expect(cspOf(buildMailSrcdoc("<p>Hi</p>", false))).not.toContain("http");
  });

  it("keeps links from navigating the frame and hides the referrer", () => {
    const document = buildMailSrcdoc('<a href="https://x.test">x</a>', false);

    expect(document).toContain('<base target="_blank">');
    expect(document).toContain('content="no-referrer"');
    expect(document).toContain('<a href="https://x.test">x</a>');
  });
});

describe("hasRemoteImages", () => {
  it("finds remote image sources and backgrounds", () => {
    expect(hasRemoteImages('<img src="https://cdn.test/a.png">')).toBe(true);
    expect(hasRemoteImages('<img src="http://cdn.test/a.png">')).toBe(true);
    expect(hasRemoteImages("<img SRC=HTTP://cdn.test/a.png>")).toBe(true);
    expect(hasRemoteImages("<td background='http://x.test/b.gif'>")).toBe(true);
    expect(
      hasRemoteImages('<div style="background:url( https://x.test/c)">'),
    ).toBe(true);
  });

  it("ignores inline images and plain links", () => {
    expect(hasRemoteImages('<img src="data:image/png;base64,AA">')).toBe(false);
    expect(hasRemoteImages('<a href="https://x.test">x</a>')).toBe(false);
  });
});
