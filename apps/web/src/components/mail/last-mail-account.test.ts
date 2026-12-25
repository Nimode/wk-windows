import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import {
  lastMailAccountStorageKey,
  readLastMailAccount,
  writeLastMailAccount,
} from "./last-mail-account";

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe("last viewed mailbox", () => {
  it("remembers the mailbox per user", () => {
    writeLastMailAccount("alice", "work");
    writeLastMailAccount("bob", "home");

    expect(readLastMailAccount("alice")).toBe("work");
    expect(readLastMailAccount("bob")).toBe("home");
    expect(readLastMailAccount("carol")).toBeUndefined();
    expect(readLastMailAccount(undefined)).toBeUndefined();
  });

  it("encodes the user id into the key", () => {
    expect(lastMailAccountStorageKey("a:b/c")).toBe(
      "wk:mail:last-account:a%3Ab%2Fc",
    );
  });

  it("does nothing without a user or with blocked storage", () => {
    writeLastMailAccount(undefined, "work");
    expect(window.localStorage.length).toBe(0);

    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(() => writeLastMailAccount("alice", "work")).not.toThrow();
    expect(readLastMailAccount("alice")).toBeUndefined();
  });
});
