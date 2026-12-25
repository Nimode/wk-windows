import { describe, expect, it } from "vite-plus/test";
import { parseInboxSearch } from "./parse-inbox-search";

describe("parseInboxSearch", () => {
  it("keeps a notification id", () => {
    expect(parseInboxSearch({ notification: "n1" })).toEqual({
      notification: "n1",
    });
  });

  it("drops anything else", () => {
    expect(parseInboxSearch({})).toEqual({});
    expect(parseInboxSearch({ notification: "" })).toEqual({});
    expect(parseInboxSearch({ notification: 3 })).toEqual({});
    expect(parseInboxSearch({ notification: "x".repeat(65) })).toEqual({});
    expect(parseInboxSearch({ other: "n1" })).toEqual({});
  });
});
