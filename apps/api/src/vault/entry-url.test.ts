import { describe, expect, it } from "vite-plus/test";
import { isAllowedEntryUrl } from "./entry-url";

describe("vault entry URLs", () => {
  it.each(["https://example.com/login", "http://192.168.1.10:8080/admin"])(
    "accepts %s",
    (value) => {
      expect(isAllowedEntryUrl(value)).toBe(true);
    },
  );

  it.each([
    "javascript:alert(1)",
    "file:///C:/Windows/system32",
    "ftp://example.com",
    "data:text/html,hi",
    "https://user:secret@example.com",
    "example.com",
    "",
  ])("rejects %s", (value) => {
    expect(isAllowedEntryUrl(value)).toBe(false);
  });
});
