import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createInstance } from "i18next";
import { I18nextProvider } from "react-i18next";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import zh from "@i18n/zh-CN.json";
import type { MailAccount, MailMessageSummary } from "@/types/mail";
import { MailListPane } from "./mail-list-pane";

const m = vi.hoisted(() => ({
  applyAction: vi.fn(),
  messages: [] as MailMessageSummary[],
}));

vi.mock("@/hooks/queries/mail/use-mail-messages", () => ({
  default: () => ({
    data: { pages: [{ items: m.messages, nextOffset: null }] },
    isPending: false,
    isError: false,
    hasNextPage: false,
    isFetchingNextPage: false,
  }),
}));
vi.mock("@/hooks/queries/mail/use-mail-view-counts", () => ({
  default: () => ({ data: { inboxUnread: 2, starred: 0, trash: 0 } }),
}));
vi.mock("@/hooks/mutations/mail/use-apply-mail-action", () => ({
  default: () => ({ mutate: m.applyAction, isPending: false }),
}));
vi.mock("@/hooks/mutations/mail/use-empty-mail-trash", () => ({
  default: () => ({ mutate: vi.fn(), isPending: false }),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const account = {
  id: "work",
  label: "工作 QQ",
  email: "me@qq.com",
} as MailAccount;

function message(id: string, accountId: string): MailMessageSummary {
  return {
    id,
    accountId,
    folder: "inbox",
    subject: `Subject ${id}`,
    fromName: "Sender",
    fromAddress: "sender@example.com",
    sentAt: "2026-03-01T10:00:00.000Z",
    snippet: `Preview ${id}`,
    hasAttachments: false,
    isRead: false,
    isFlagged: false,
  };
}

async function renderPane() {
  const i18n = createInstance();
  await i18n.init({ lng: "zh-CN", resources: { "zh-CN": zh } });
  render(
    <I18nextProvider i18n={i18n}>
      <MailListPane
        account={account}
        filters={{ view: "inbox", accountId: "work", unreadOnly: false, q: "" }}
        search=""
        onViewChange={vi.fn()}
        onUnreadOnlyChange={vi.fn()}
        onSearchChange={vi.fn()}
        onOpen={vi.fn()}
        onRemoved={vi.fn()}
      />
    </I18nextProvider>,
  );
}

describe("MailListPane", () => {
  it("names the mailbox and has no account filter or per-row account", async () => {
    m.messages = [message("m1", "work")];
    await renderPane();

    expect(screen.getByRole("heading", { name: "工作 QQ" })).toBeTruthy();
    expect(screen.getByText("me@qq.com")).toBeTruthy();
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.getByRole("button", { name: zh.mail.page.unreadOnly }));
    const row = screen.getByRole("button", { name: /Subject m1/ });
    expect(row.textContent).not.toContain("工作 QQ");
  });

  it("only sends the current account's messages to a batch action", async () => {
    // A stale row from another mailbox must never be acted on from here.
    m.messages = [
      message("m1", "work"),
      message("m2", "home"),
      message("m3", "work"),
    ];
    await renderPane();

    fireEvent.click(
      screen.getByRole("checkbox", { name: zh.mail.list.selectAll }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: zh.mail.actions.markRead }),
    );

    expect(m.applyAction).toHaveBeenCalledTimes(1);
    expect(m.applyAction.mock.calls[0]?.[0]).toEqual({
      action: "markRead",
      ids: ["m1", "m3"],
    });
  });
});
