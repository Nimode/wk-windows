import { describe, expect, it } from "vite-plus/test";
import { runWithConcurrency } from "./run-with-concurrency";

describe("runWithConcurrency", () => {
  it("processes every item without exceeding the limit", async () => {
    let active = 0;
    let peak = 0;
    const done: number[] = [];

    await runWithConcurrency([1, 2, 3, 4, 5], 2, async (item) => {
      active += 1;
      peak = Math.max(peak, active);
      await new Promise((resolve) => setTimeout(resolve, 5));
      done.push(item);
      active -= 1;
    });

    expect(done.sort()).toEqual([1, 2, 3, 4, 5]);
    expect(peak).toBe(2);
  });

  it("does nothing for an empty list", async () => {
    await expect(
      runWithConcurrency([], 3, async () => {
        throw new Error("not called");
      }),
    ).resolves.toBeUndefined();
  });
});
