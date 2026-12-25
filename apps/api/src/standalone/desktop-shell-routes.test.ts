import { describe, expect, it } from "vite-plus/test";
import { isDesktopTokenValid } from "./desktop-shell-routes";

describe("isDesktopTokenValid", () => {
  it("accepts only the exact token", () => {
    expect(isDesktopTokenValid("abc123", "abc123")).toBe(true);
    expect(isDesktopTokenValid("abc123", "abc124")).toBe(false);
    expect(isDesktopTokenValid("abc123", "abc1234")).toBe(false);
  });

  it("rejects a missing token on either side", () => {
    expect(isDesktopTokenValid("abc123", undefined)).toBe(false);
    expect(isDesktopTokenValid("abc123", "")).toBe(false);
    expect(isDesktopTokenValid("", "")).toBe(false);
  });
});
