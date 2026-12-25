import { describe, expect, it } from "vite-plus/test";
import { planFlagFetch, planFlagUpdates, planRemovals } from "./plan-reconcile";

const row = (id: string, uid: number, isRead = false, isFlagged = false) => ({
  id,
  uid,
  isRead,
  isFlagged,
});

describe("planFlagUpdates", () => {
  it("mirrors the server's \\Seen and \\Flagged", () => {
    const local = [row("a", 1), row("b", 2, true, true), row("c", 3, true)];
    const server = new Map([
      [1, new Set(["\\Seen"])],
      [2, new Set<string>()],
      [3, new Set(["\\seen", "$Label"])],
    ]);

    expect(planFlagUpdates(local, server)).toEqual([
      { id: "a", isRead: true, isFlagged: false },
      { id: "b", isRead: false, isFlagged: false },
    ]);
  });

  it("leaves UIDs the server did not report alone", () => {
    expect(planFlagUpdates([row("a", 1, true)], new Map())).toEqual([]);
  });
});

describe("planRemovals", () => {
  it("removes rows whose UID is gone from the mailbox", () => {
    expect(
      planRemovals([row("a", 1), row("b", 2), row("c", 3)], [1, 3, 99]),
    ).toEqual(["b"]);
  });

  it("removes everything when the mailbox has none of them", () => {
    expect(planRemovals([row("a", 1)], [])).toEqual(["a"]);
  });
});

describe("planFlagFetch", () => {
  it("fetches only changes with CONDSTORE", () => {
    expect(
      planFlagFetch({
        condstore: true,
        storedModseq: "100",
        serverModseq: "120",
      }),
    ).toEqual({ kind: "changedSince", modseq: 100n });
  });

  it("skips the fetch when nothing changed", () => {
    expect(
      planFlagFetch({
        condstore: true,
        storedModseq: "120",
        serverModseq: "120",
      }),
    ).toEqual({ kind: "skip" });
  });

  it("fetches every flag without CONDSTORE, a stored value, or after a reset", () => {
    expect(
      planFlagFetch({ condstore: false, storedModseq: "1", serverModseq: "2" }),
    ).toEqual({ kind: "all" });
    expect(
      planFlagFetch({ condstore: true, storedModseq: null, serverModseq: "2" }),
    ).toEqual({ kind: "all" });
    expect(
      planFlagFetch({ condstore: true, storedModseq: "9", serverModseq: "2" }),
    ).toEqual({ kind: "all" });
  });
});
