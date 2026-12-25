import { cleanup, render, screen } from "@testing-library/react";
import { createInstance } from "i18next";
import { type ReactNode, useEffect } from "react";
import { I18nextProvider } from "react-i18next";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import zh from "@i18n/zh-CN.json";
import { readLastMailAccount, writeLastMailAccount } from "./last-mail-account";
import { MailPage } from "./mail-page";

const m = vi.hoisted(() => ({
  accounts: [] as Array<{ id: string; label: string; email: string }>,
  mounted: vi.fn(),
}));

vi.mock("@/hooks/queries/mail/use-mail-accounts", () => ({
  default: () => ({
    data: m.accounts,
    isSuccess: true,
    isError: false,
    refetch: vi.fn(),
  }),
}));
vi.mock("@/components/providers/auth-provider/hooks/use-auth", () => ({
  default: () => ({ user: { id: "alice" } }),
}));
vi.mock("@/components/common/workspace-layout", () => ({
  default: ({
    title,
    headerActions,
    children,
  }: {
    title: string;
    headerActions?: ReactNode;
    children: ReactNode;
  }) => (
    <div>
      <h1>{title}</h1>
      {headerActions}
      {children}
    </div>
  ),
}));
vi.mock("@/components/page-title", () => ({ default: () => null }));
vi.mock("./mail-no-accounts", () => ({
  MailNoAccounts: () => <p>no-accounts</p>,
}));
vi.mock("./mail-sync-button", () => ({
  MailSyncButton: ({ account }: { account: { id: string } }) => (
    <p>sync:{account.id}</p>
  ),
}));
vi.mock("./mail-mailbox", () => ({
  MailMailbox: ({ account }: { account: { id: string } }) => {
    useEffect(() => m.mounted(account.id), [account.id]);
    return <p>mailbox:{account.id}</p>;
  },
}));

let i18n: ReturnType<typeof createInstance>;

beforeEach(async () => {
  i18n = createInstance();
  await i18n.init({ lng: "zh-CN", resources: { "zh-CN": zh } });
  m.accounts = [
    { id: "work", label: "工作 QQ", email: "w@qq.com" },
    { id: "home", label: "家里 163", email: "h@163.com" },
  ];
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  window.localStorage.clear();
});

function page(requested: string | undefined, onRedirect = vi.fn()) {
  return (
    <I18nextProvider i18n={i18n}>
      <MailPage requestedAccountId={requested} onRedirect={onRedirect} />
    </I18nextProvider>
  );
}

describe("MailPage", () => {
  it("replaces a missing or unknown account with the first one", () => {
    for (const requested of [undefined, "deleted"]) {
      const onRedirect = vi.fn();
      const { unmount } = render(page(requested, onRedirect));
      expect(onRedirect).toHaveBeenCalledWith("work");
      unmount();
    }
    // Nothing is remembered until the URL names the mailbox.
    expect(readLastMailAccount("alice")).toBeUndefined();
  });

  it("prefers the mailbox viewed last when none is named", () => {
    writeLastMailAccount("alice", "home");
    const onRedirect = vi.fn();
    render(page(undefined, onRedirect));
    expect(onRedirect).toHaveBeenCalledWith("home");
  });

  it("shows the named mailbox, its title and sync button, and remembers it", () => {
    const onRedirect = vi.fn();
    render(page("home", onRedirect));

    expect(onRedirect).not.toHaveBeenCalled();
    expect(
      screen.getByRole("heading", { name: "邮件 · 家里 163" }),
    ).toBeTruthy();
    expect(screen.getByText("sync:home")).toBeTruthy();
    expect(screen.getByText("mailbox:home")).toBeTruthy();
    expect(readLastMailAccount("alice")).toBe("home");
  });

  it("starts the mailbox over when the account changes", () => {
    const { rerender } = render(page("work"));
    rerender(page("home"));

    expect(m.mounted.mock.calls).toEqual([["work"], ["home"]]);
    expect(readLastMailAccount("alice")).toBe("home");
  });

  it("shows the empty state without accounts", () => {
    m.accounts = [];
    const onRedirect = vi.fn();
    render(page("work", onRedirect));

    expect(screen.getByText("no-accounts")).toBeTruthy();
    expect(onRedirect).not.toHaveBeenCalled();
  });
});
