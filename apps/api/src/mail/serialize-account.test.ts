import { describe, expect, it } from "vite-plus/test";
import { serializeMailAccount } from "./serialize-account";

const row = {
  id: "acc_1",
  userId: "user_1",
  label: "工作邮箱",
  email: "me@qq.com",
  provider: "qq",
  host: "imap.qq.com",
  port: 993,
  secure: true,
  username: "me@qq.com",
  password: "mail:v1:iv.tag.ciphertext",
  enabled: true,
  syncIntervalMinutes: 5,
  sortOrder: 0,
  uidValidity: 1,
  lastSeenUid: 10,
  lastSyncAt: null,
  lastSyncStatus: null,
  lastSyncErrorCode: null,
  lastSyncError: null,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-01T00:00:00.000Z"),
};

describe("serializeMailAccount", () => {
  it("never includes the stored password", () => {
    const serialized = serializeMailAccount(row);

    expect(serialized).not.toHaveProperty("password");
    expect(JSON.stringify(serialized)).not.toContain("ciphertext");
    expect(serialized.hasPassword).toBe(true);
  });

  it("keeps sync internals and the owner private", () => {
    const serialized = serializeMailAccount(row);

    expect(serialized).not.toHaveProperty("userId");
    expect(serialized).not.toHaveProperty("uidValidity");
    expect(serialized).not.toHaveProperty("lastSeenUid");
    expect(serialized.syncing).toBe(false);
  });
});
