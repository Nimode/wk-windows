import { describe, expect, it } from "vite-plus/test";
import { buildSnippet } from "./build-snippet";

describe("buildSnippet", () => {
  it("flattens whitespace", () => {
    expect(buildSnippet("  你好，\n\n  明天\t开会  ")).toBe("你好， 明天 开会");
  });

  it("returns an empty preview for empty bodies", () => {
    expect(buildSnippet(null)).toBe("");
    expect(buildSnippet("")).toBe("");
  });

  it("drops inline image placeholders", () => {
    expect(buildSnippet("[cid:logo.png] Hello [image: banner]")).toBe("Hello");
  });

  it("caps the preview at 200 characters", () => {
    const snippet = buildSnippet("字".repeat(500));
    expect(Array.from(snippet)).toHaveLength(201);
    expect(snippet.endsWith("…")).toBe(true);
  });
});
