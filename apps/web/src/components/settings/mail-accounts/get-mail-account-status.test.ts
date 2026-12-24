import { describe, expect, it } from "vite-plus/test";
import { getMailAccountStatus } from "./get-mail-account-status";

const base = {
  enabled: true,
  syncing: false,
  lastSyncAt: "2026-03-01T00:00:00.000Z",
  lastSyncStatus: "ok" as const,
};

describe("getMailAccountStatus", () => {
  it("reports a healthy account as synced", () => {
    expect(getMailAccountStatus(base)).toEqual({
      tone: "success",
      labelKey: "mail:accounts.statusOk",
    });
  });

  it("puts a running sync and failures ahead of the paused state", () => {
    expect(getMailAccountStatus({ ...base, syncing: true }).labelKey).toBe(
      "mail:accounts.statusSyncing",
    );
    expect(
      getMailAccountStatus({ ...base, enabled: false, lastSyncStatus: "error" })
        .tone,
    ).toBe("destructive");
    expect(getMailAccountStatus({ ...base, enabled: false }).labelKey).toBe(
      "mail:accounts.statusPaused",
    );
  });

  it("waits for the first sync of a new account", () => {
    expect(
      getMailAccountStatus({ ...base, lastSyncAt: null, lastSyncStatus: null })
        .labelKey,
    ).toBe("mail:accounts.statusPending");
  });
});
