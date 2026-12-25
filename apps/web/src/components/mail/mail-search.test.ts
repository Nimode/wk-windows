import { describe, expect, it } from "vite-plus/test";
import { parseMailSearch } from "./mail-search";

describe("parseMailSearch", () => {
  it("keeps an account id", () => {
    expect(parseMailSearch({ account: "acc_1" })).toEqual({ account: "acc_1" });
  });

  it("drops a missing, empty, non-string or oversized account", () => {
    expect(parseMailSearch({})).toEqual({});
    expect(parseMailSearch({ account: "" })).toEqual({});
    expect(parseMailSearch({ account: 12 })).toEqual({});
    expect(parseMailSearch({ account: ["a"] })).toEqual({});
    expect(parseMailSearch({ account: "x".repeat(65) })).toEqual({});
  });

  it("ignores other parameters", () => {
    expect(parseMailSearch({ account: "a", view: "trash" })).toEqual({
      account: "a",
    });
  });

  it("keeps a message to open within the account", () => {
    expect(parseMailSearch({ account: "a", message: "m1" })).toEqual({
      account: "a",
      message: "m1",
    });
    expect(parseMailSearch({ message: "m1" })).toEqual({});
    expect(parseMailSearch({ account: "a", message: 5 })).toEqual({
      account: "a",
    });
  });
});
