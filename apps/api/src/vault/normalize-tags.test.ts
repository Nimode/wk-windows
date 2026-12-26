import { describe, expect, it } from "vite-plus/test";
import { normalizeTags } from "./normalize-tags";

describe("normalizeTags", () => {
  it("keeps the first spelling of tags that differ only in case", () => {
    expect(normalizeTags(["Work", "home", "work", "HOME", "运维"])).toEqual([
      "Work",
      "home",
      "运维",
    ]);
  });
});
