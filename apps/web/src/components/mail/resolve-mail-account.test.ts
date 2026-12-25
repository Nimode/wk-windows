import { describe, expect, it } from "vite-plus/test";
import { resolveMailAccountId } from "./resolve-mail-account";

const accounts = [{ id: "work" }, { id: "home" }];

describe("resolveMailAccountId", () => {
  it("keeps a requested account that exists", () => {
    expect(resolveMailAccountId(accounts, "home", "work")).toBe("home");
  });

  it("falls back to the remembered account, then the first", () => {
    expect(resolveMailAccountId(accounts, undefined, "home")).toBe("home");
    expect(resolveMailAccountId(accounts, "gone", "home")).toBe("home");
    expect(resolveMailAccountId(accounts, undefined, undefined)).toBe("work");
    expect(resolveMailAccountId(accounts, "gone", "also-gone")).toBe("work");
  });

  it("has nothing to open without accounts", () => {
    expect(resolveMailAccountId([], "work", "work")).toBeUndefined();
  });
});
