import { describe, expect, it } from "vite-plus/test";
import {
  formatMailAddress,
  formatMailAddressList,
  mailSenderLabel,
} from "./format-mail-address";

describe("formatMailAddress", () => {
  it("shows the name with the address", () => {
    expect(formatMailAddress({ name: "张三", address: "zs@qq.com" })).toBe(
      "张三 <zs@qq.com>",
    );
  });

  it("falls back to whichever part is known", () => {
    expect(formatMailAddress({ name: null, address: "a@x.com" })).toBe(
      "a@x.com",
    );
    expect(formatMailAddress({ name: "Team", address: null })).toBe("Team");
    expect(formatMailAddress({ name: "a@x.com", address: "a@x.com" })).toBe(
      "a@x.com",
    );
  });

  it("joins lists and skips empty entries", () => {
    expect(
      formatMailAddressList([
        { name: "A", address: "a@x.com" },
        { name: null, address: null },
        { name: null, address: "b@x.com" },
      ]),
    ).toBe("A <a@x.com>, b@x.com");
  });

  it("prefers the sender's name in lists", () => {
    expect(mailSenderLabel("Alice", "a@x.com")).toBe("Alice");
    expect(mailSenderLabel(null, "a@x.com")).toBe("a@x.com");
    expect(mailSenderLabel(null, null)).toBeNull();
  });
});
