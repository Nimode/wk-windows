import { describe, expect, it } from "vite-plus/test";
import { truncateUtf8 } from "./truncate-utf8";

describe("truncateUtf8", () => {
  it("leaves bodies under the limit alone", () => {
    expect(truncateUtf8("你好 world", 100)).toEqual({
      value: "你好 world",
      truncated: false,
    });
  });

  it("cuts at the byte limit and flags it", () => {
    const result = truncateUtf8("a".repeat(50), 10);
    expect(result).toEqual({ value: "a".repeat(10), truncated: true });
  });

  it("never splits a multi-byte character", () => {
    // Each 中 is 3 bytes; 10 bytes holds three of them.
    const result = truncateUtf8("中".repeat(10), 10);
    expect(result).toEqual({ value: "中中中", truncated: true });
    expect(Buffer.byteLength(result.value)).toBeLessThanOrEqual(10);
  });

  it("does not split surrogate pairs", () => {
    const result = truncateUtf8("😀😀😀", 6);
    expect(result).toEqual({ value: "😀", truncated: true });
  });
});
