import { describe, expect, it } from "vite-plus/test";
import { isRunning, runExclusive } from "./sync-guard";

function deferred() {
  let resolve!: (value: string) => void;
  const promise = new Promise<string>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe("runExclusive", () => {
  it("joins a running task instead of starting a second one", async () => {
    const gate = deferred();
    let starts = 0;
    const task = () => {
      starts += 1;
      return gate.promise;
    };

    const first = runExclusive("account-1", task);
    const second = runExclusive("account-1", task);
    expect(isRunning("account-1")).toBe(true);

    gate.resolve("done");
    await expect(Promise.all([first, second])).resolves.toEqual([
      "done",
      "done",
    ]);
    expect(starts).toBe(1);
    expect(isRunning("account-1")).toBe(false);
  });

  it("keeps accounts independent and releases after a failure", async () => {
    const failing = runExclusive("account-a", async () => {
      throw new Error("boom");
    });
    const other = runExclusive("account-b", async () => "ok");

    await expect(failing).rejects.toThrow("boom");
    await expect(other).resolves.toBe("ok");
    await expect(runExclusive("account-a", async () => "again")).resolves.toBe(
      "again",
    );
  });
});
