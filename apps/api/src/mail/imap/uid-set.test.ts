import { describe, expect, it } from "vite-plus/test";
import { toUidSet } from "./uid-set";

describe("toUidSet", () => {
  it("collapses runs into ranges", () => {
    expect(toUidSet([7, 1, 2, 3, 9, 10])).toBe("1:3,7,9:10");
  });

  it("drops duplicates and invalid UIDs", () => {
    expect(toUidSet([5, 5, 0, -1, 1.5])).toBe("5");
    expect(toUidSet([])).toBe("");
  });
});
