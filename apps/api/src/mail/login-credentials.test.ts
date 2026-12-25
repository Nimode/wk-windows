import { describe, expect, it } from "vite-plus/test";
import {
  normalizeMailPassword,
  resolveLoginUsername,
} from "./login-credentials";

describe("resolveLoginUsername", () => {
  it.each(["qq", "163", "gmail", "icloud"] as const)(
    "always logs in to %s with the full address",
    (provider) => {
      expect(
        resolveLoginUsername({
          provider,
          email: " me@example.com ",
          username: "123456",
        }),
      ).toBe("me@example.com");
    },
  );

  it("uses a custom server's username, falling back to the address", () => {
    expect(
      resolveLoginUsername({
        provider: "custom",
        email: "me@example.com",
        username: " corp\\me ",
      }),
    ).toBe("corp\\me");
    expect(
      resolveLoginUsername({
        provider: "custom",
        email: "me@example.com",
        username: "  ",
      }),
    ).toBe("me@example.com");
    expect(
      resolveLoginUsername({ provider: "custom", email: "me@example.com" }),
    ).toBe("me@example.com");
  });
});

describe("normalizeMailPassword", () => {
  it("drops every space from authorization codes and Google app passwords", () => {
    expect(normalizeMailPassword("qq", " abcd efgh\nijkl mnop ")).toBe(
      "abcdefghijklmnop",
    );
    expect(normalizeMailPassword("163", "ABCD EFGH\r\n")).toBe("ABCDEFGH");
    expect(normalizeMailPassword("gmail", "abcd efgh ijkl mnop")).toBe(
      "abcdefghijklmnop",
    );
  });

  it("only trims the ends for other providers", () => {
    expect(normalizeMailPassword("icloud", " abcd-efgh-ijkl-mnop\n")).toBe(
      "abcd-efgh-ijkl-mnop",
    );
    expect(normalizeMailPassword("custom", "  pass word  ")).toBe("pass word");
  });
});
