import { describe, expect, it } from "vite-plus/test";
import type { MailAccount } from "@/types/mail";
import { summarizeMailSync } from "./summarize-mail-sync";

function account(overrides: Partial<MailAccount>): MailAccount {
  return {
    id: "a",
    label: "A",
    email: "a@qq.com",
    provider: "qq",
    host: "imap.qq.com",
    port: 993,
    secure: true,
    username: "a@qq.com",
    hasPassword: true,
    enabled: true,
    syncIntervalMinutes: 5,
    syncing: false,
    lastSyncAt: null,
    lastSyncStatus: null,
    lastSyncErrorCode: null,
    lastSyncError: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("summarizeMailSync", () => {
  it("reports the latest sync across accounts", () => {
    expect(
      summarizeMailSync([
        account({ lastSyncAt: "2026-03-01T10:00:00.000Z" }),
        account({ lastSyncAt: "2026-03-01T12:00:00.000Z" }),
        account({ lastSyncAt: null }),
      ]),
    ).toEqual({
      lastSyncAt: "2026-03-01T12:00:00.000Z",
      hasErrors: false,
      syncing: false,
    });
  });

  it("flags failures of enabled accounts only", () => {
    expect(
      summarizeMailSync([account({ enabled: false, lastSyncStatus: "error" })])
        .hasErrors,
    ).toBe(false);
    expect(
      summarizeMailSync([account({ lastSyncStatus: "error" })]).hasErrors,
    ).toBe(true);
  });

  it("handles no accounts", () => {
    expect(summarizeMailSync([])).toEqual({
      lastSyncAt: null,
      hasErrors: false,
      syncing: false,
    });
  });
});
