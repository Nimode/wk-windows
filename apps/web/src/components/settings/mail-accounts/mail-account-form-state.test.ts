import { describe, expect, it } from "vite-plus/test";
import type { MailAccount } from "@/types/mail";
import {
  applyEmail,
  applyProvider,
  applySecure,
  canSubmitMailAccount,
  createMailAccountFormState,
  toCreateMailAccountRequest,
  toTestMailConnectionRequest,
  toUpdateMailAccountRequest,
} from "./mail-account-form-state";

const account: MailAccount = {
  id: "acc_1",
  label: "Work",
  email: "me@163.com",
  provider: "163",
  host: "imap.163.com",
  port: 993,
  secure: true,
  username: "me@163.com",
  hasPassword: true,
  enabled: false,
  syncIntervalMinutes: 30,
  syncing: false,
  lastSyncAt: null,
  lastSyncStatus: null,
  lastSyncErrorCode: null,
  lastSyncError: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  inboxUnread: 0,
};

describe("mail account form state", () => {
  it("starts a new account from the QQ preset with a 5 minute interval", () => {
    expect(createMailAccountFormState()).toMatchObject({
      provider: "qq",
      host: "imap.qq.com",
      port: "993",
      secure: true,
      enabled: true,
      syncIntervalMinutes: 5,
    });
  });

  it("loads an account without its password", () => {
    expect(createMailAccountFormState(account)).toMatchObject({
      label: "Work",
      username: "",
      password: "",
      enabled: false,
      syncIntervalMinutes: 30,
    });
  });

  it("prefills servers from presets but keeps custom values editable", () => {
    const custom = applyProvider(
      {
        ...createMailAccountFormState(),
        host: "mail.example.com",
        port: "143",
      },
      "custom",
    );
    expect(custom).toMatchObject({ host: "mail.example.com", port: "143" });
    expect(applyProvider(custom, "gmail")).toMatchObject({
      host: "imap.gmail.com",
      port: "993",
      secure: true,
    });
  });

  it("detects the provider from the address only when asked", () => {
    const state = createMailAccountFormState();
    expect(applyEmail(state, "me@icloud.com", true).host).toBe(
      "imap.mail.me.com",
    );
    expect(applyEmail(state, "me@icloud.com", false).host).toBe("imap.qq.com");
  });

  it("moves default ports when TLS is toggled", () => {
    const state = {
      ...createMailAccountFormState(),
      provider: "custom" as const,
    };
    expect(applySecure(state, false)).toMatchObject({
      secure: false,
      port: "143",
    });
    expect(applySecure({ ...state, port: "1993" }, false).port).toBe("1993");
  });

  it("requires a password for new accounts only", () => {
    const state = { ...createMailAccountFormState(), email: "me@qq.com" };
    expect(canSubmitMailAccount(state, false)).toBe(false);
    expect(canSubmitMailAccount({ ...state, password: "code" }, false)).toBe(
      true,
    );
    expect(canSubmitMailAccount(state, true)).toBe(true);
    expect(canSubmitMailAccount({ ...state, port: "70000" }, true)).toBe(false);
  });

  it("builds requests that default the label and username to the address", () => {
    const state = {
      ...createMailAccountFormState(),
      email: " me@qq.com ",
      password: "code",
    };
    expect(toCreateMailAccountRequest(state)).toMatchObject({
      label: "me@qq.com",
      email: "me@qq.com",
      username: "me@qq.com",
      port: 993,
      password: "code",
    });
  });

  it("keeps the saved password when the edit leaves it empty", () => {
    const request = toUpdateMailAccountRequest(
      createMailAccountFormState(account),
    );
    expect(request).not.toHaveProperty("password");
    expect(
      toTestMailConnectionRequest(
        createMailAccountFormState(account),
        account.id,
      ),
    ).toMatchObject({ accountId: "acc_1" });
    expect(
      toTestMailConnectionRequest(
        { ...createMailAccountFormState(account), password: "new" },
        account.id,
      ),
    ).not.toHaveProperty("accountId");
  });
});

describe("preset login names", () => {
  it("never sends a username typed for a preset", () => {
    const state = {
      ...createMailAccountFormState(),
      email: "me@qq.com",
      username: "123456",
      password: "code",
    };
    expect(toCreateMailAccountRequest(state).username).toBe("me@qq.com");
    expect(toTestMailConnectionRequest(state).username).toBe("me@qq.com");
    expect(toTestMailConnectionRequest(state).provider).toBe("qq");
  });

  it("keeps a custom server's username and clears it when picking a preset", () => {
    const custom = {
      ...applyProvider(createMailAccountFormState(), "custom"),
      email: "me@corp.example",
      username: "corp-login",
    };
    expect(toCreateMailAccountRequest(custom).username).toBe("corp-login");
    expect(applyProvider(custom, "163").username).toBe("");
  });

  it("does not show a stored preset username when editing", () => {
    expect(
      createMailAccountFormState({ ...account, username: "123456" }).username,
    ).toBe("");
  });
});
