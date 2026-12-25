import { describe, expect, it } from "vite-plus/test";
import { accountOrderProblem } from "./validate-account-order";

describe("accountOrderProblem", () => {
  const owned = ["a", "b", "c"];

  it("accepts every owned account exactly once, in any order", () => {
    expect(accountOrderProblem(["c", "a", "b"], owned)).toBeNull();
  });

  it("rejects repeated, unknown and missing ids", () => {
    expect(accountOrderProblem(["a", "a", "b", "c"], owned)).toMatch(/repeat/);
    expect(accountOrderProblem(["a", "b", "x"], owned)).toMatch(/Unknown/);
    expect(accountOrderProblem(["a", "b"], owned)).toMatch(/Every/);
  });

  it("rejects any id when the user has no accounts", () => {
    expect(accountOrderProblem(["a"], [])).toMatch(/Unknown/);
  });
});
