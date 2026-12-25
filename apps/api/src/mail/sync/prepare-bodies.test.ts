import { describe, expect, it } from "vite-plus/test";
import { prepareBodies } from "./prepare-bodies";

describe("prepareBodies", () => {
  it("sanitizes HTML and keeps text", () => {
    expect(
      prepareBodies('<p>Hi<img src=x onerror="alert(1)"></p>', "Hi"),
    ).toEqual({
      // The handler goes; the relative src could point at the local app.
      html: "<p>Hi<img /></p>",
      htmlTruncated: false,
      text: "Hi",
      textTruncated: false,
    });
  });

  it("flags bodies cut at the size cap", () => {
    const result = prepareBodies(
      `<p>${"a".repeat(100)}</p>`,
      "b".repeat(100),
      40,
    );

    expect(result.htmlTruncated).toBe(true);
    expect(Buffer.byteLength(result.html ?? "")).toBeLessThanOrEqual(40);
    expect(result.text).toBe("b".repeat(40));
    expect(result.textTruncated).toBe(true);
  });

  it("stores nothing for empty or script-only HTML", () => {
    expect(prepareBodies("<script>alert(1)</script>", undefined)).toEqual({
      html: null,
      htmlTruncated: false,
      text: null,
      textTruncated: false,
    });
    expect(prepareBodies(false, "")).toMatchObject({ html: null, text: null });
  });
});
