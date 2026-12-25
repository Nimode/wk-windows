import { describe, expect, it } from "vite-plus/test";
import { selectedIdsInAccount } from "./selected-ids-in-account";

describe("selectedIdsInAccount", () => {
  const messages = [
    { id: "m1", accountId: "work" },
    { id: "m2", accountId: "home" },
    { id: "m3", accountId: "work" },
  ];

  it("keeps only the current account's selected messages, in order", () => {
    expect(
      selectedIdsInAccount(messages, ["m3", "m2", "m1", "gone"], "work"),
    ).toEqual(["m3", "m1"]);
  });

  it("is empty when nothing selected is in the account", () => {
    expect(selectedIdsInAccount(messages, ["m2"], "work")).toEqual([]);
  });
});
