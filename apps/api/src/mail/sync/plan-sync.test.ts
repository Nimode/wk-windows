import { describe, expect, it } from "vite-plus/test";
import { nextLastSeenUid, planSync, selectUidsToFetch } from "./plan-sync";

const now = new Date("2026-03-31T12:00:00.000Z");

describe("planSync", () => {
  it("searches the last 30 days on the first sync", () => {
    expect(
      planSync(
        { uidValidity: null, lastSeenUid: null },
        { uidValidity: 7, uidNext: 100 },
        now,
        30,
      ),
    ).toEqual({
      kind: "window",
      since: new Date("2026-03-01T12:00:00.000Z"),
      validityChanged: false,
    });
  });

  it("continues by UID once the mailbox is known", () => {
    expect(
      planSync(
        { uidValidity: 7, lastSeenUid: 42 },
        { uidValidity: 7, uidNext: 100 },
        now,
        30,
      ),
    ).toEqual({ kind: "incremental", afterUid: 42 });
  });

  it("re-runs the window when UIDVALIDITY changes", () => {
    const plan = planSync(
      { uidValidity: 7, lastSeenUid: 42 },
      { uidValidity: 8, uidNext: 5 },
      now,
      30,
    );
    expect(plan).toMatchObject({ kind: "window", validityChanged: true });
  });
});

describe("selectUidsToFetch", () => {
  it("drops UIDs already seen, including the n:* echo", () => {
    expect(
      selectUidsToFetch(
        { kind: "incremental", afterUid: 42 },
        [42, 44, 43],
        10,
      ),
    ).toEqual({ uids: [43, 44], capped: false });
  });

  it("caps a run to the oldest messages first", () => {
    const plan = {
      kind: "window",
      since: now,
      validityChanged: false,
    } as const;
    expect(selectUidsToFetch(plan, [9, 3, 5, 3, 7], 3)).toEqual({
      uids: [3, 5, 7],
      capped: true,
    });
  });
});

describe("nextLastSeenUid", () => {
  const window = {
    kind: "window",
    since: now,
    validityChanged: false,
  } as const;

  it("jumps to the newest server UID after a complete run", () => {
    expect(
      nextLastSeenUid({
        plan: window,
        processedUids: [3, 5],
        complete: true,
        uidNext: 120,
      }),
    ).toBe(119);
  });

  it("resumes after the last stored message when a run is cut short", () => {
    expect(
      nextLastSeenUid({
        plan: window,
        processedUids: [3, 5],
        complete: false,
        uidNext: 120,
      }),
    ).toBe(5);
  });

  it("stays on the date window when a window run has nothing to resume from", () => {
    expect(
      nextLastSeenUid({
        plan: window,
        processedUids: [],
        complete: false,
        uidNext: 120,
      }),
    ).toBeNull();
    expect(
      nextLastSeenUid({
        plan: window,
        processedUids: [],
        complete: true,
        uidNext: null,
      }),
    ).toBeNull();
  });

  it("never moves backwards", () => {
    expect(
      nextLastSeenUid({
        plan: { kind: "incremental", afterUid: 50 },
        processedUids: [],
        complete: false,
        uidNext: null,
      }),
    ).toBe(50);
  });
});
