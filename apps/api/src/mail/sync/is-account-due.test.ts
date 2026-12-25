import { describe, expect, it } from "vite-plus/test";
import { isAccountDue } from "./is-account-due";

const now = new Date("2026-03-31T12:00:00.000Z");
const minutesAgo = (minutes: number) =>
  new Date(now.getTime() - minutes * 60_000);

describe("isAccountDue", () => {
  it("syncs a new account right away", () => {
    expect(
      isAccountDue(
        { enabled: true, lastSyncAt: null, syncIntervalMinutes: 15 },
        now,
      ),
    ).toBe(true);
  });

  it("waits for the account's interval", () => {
    const account = { enabled: true, syncIntervalMinutes: 15 };
    expect(isAccountDue({ ...account, lastSyncAt: minutesAgo(14) }, now)).toBe(
      false,
    );
    expect(isAccountDue({ ...account, lastSyncAt: minutesAgo(15) }, now)).toBe(
      true,
    );
  });

  it("continues a capped run on the next tick", () => {
    expect(
      isAccountDue(
        { enabled: true, lastSyncAt: minutesAgo(1), syncIntervalMinutes: 60 },
        now,
        true,
      ),
    ).toBe(true);
  });

  it("never syncs paused accounts", () => {
    expect(
      isAccountDue(
        { enabled: false, lastSyncAt: null, syncIntervalMinutes: 5 },
        now,
        true,
      ),
    ).toBe(false);
  });
  it.each(["auth_failed", "unsafe_login", "credentials_unreadable"])(
    "stops automatic syncs after a rejected login (%s)",
    (lastSyncErrorCode) => {
      expect(
        isAccountDue(
          {
            enabled: true,
            lastSyncAt: minutesAgo(600),
            syncIntervalMinutes: 5,
            lastSyncErrorCode,
          },
          now,
          true,
        ),
      ).toBe(false);
    },
  );

  it("keeps retrying network failures on the interval", () => {
    expect(
      isAccountDue(
        {
          enabled: true,
          lastSyncAt: minutesAgo(5),
          syncIntervalMinutes: 5,
          lastSyncErrorCode: "timeout",
        },
        now,
      ),
    ).toBe(true);
  });
});
