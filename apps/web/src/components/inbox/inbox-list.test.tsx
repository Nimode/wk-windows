import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { createInstance } from "i18next";
import { I18nextProvider } from "react-i18next";
import { afterEach, expect, it, vi } from "vite-plus/test";
import zh from "@i18n/zh-CN.json";
import type { Notification } from "@/types/notification";
import { InboxList } from "./inbox-list";

const markRead = vi.fn();
const clear = vi.fn();
vi.mock(
  "@/hooks/mutations/notification/use-mark-all-notifications-as-read",
  () => ({
    default: () => ({ mutate: markRead }),
  }),
);
vi.mock("@/hooks/mutations/notification/use-clear-notifications", () => ({
  default: () => ({ mutate: clear }),
}));
vi.mock("./use-inbox-shortcuts", () => ({ useInboxShortcuts: vi.fn() }));
vi.mock("./inbox-list-item", () => ({ InboxListItem: () => null }));

afterEach(cleanup);

it("keeps localized filters, unread counts and compact actions independently accessible", async () => {
  const i18n = createInstance();
  await i18n.init({ lng: "zh-CN", resources: { "zh-CN": zh } });
  const notifications = Array.from(
    { length: 1001 },
    (_, index) =>
      ({
        id: String(index),
        createdAt: "2026-07-12T10:00:00Z",
        isRead: false,
      }) as Notification,
  );
  render(
    <I18nextProvider i18n={i18n}>
      <InboxList
        notifications={notifications}
        workspaceId="workspace-1"
        selectedId={undefined}
        onSelect={vi.fn()}
      />
    </I18nextProvider>,
  );
  const filters = within(
    screen.getByRole("group", { name: zh.notifications.inbox.filters.label }),
  );
  const unread = filters.getByRole("button", {
    name: `${zh.notifications.inbox.filters.unread} 1001`,
  });
  fireEvent.click(unread);
  expect(unread).toHaveAttribute("aria-pressed", "true");
  const mark = screen.getByRole("button", {
    name: zh.common.actions.markAllRead,
  });
  expect(mark).toHaveAttribute("title", zh.common.actions.markAllRead);
  fireEvent.click(mark);
  expect(markRead).toHaveBeenCalledTimes(1);
  fireEvent.click(
    screen.getByRole("button", { name: zh.notifications.clearAll }),
  );
  expect(clear).not.toHaveBeenCalled();
  const dialog = within(
    screen.getByRole("alertdialog", {
      name: zh.notifications.clearDialogTitle,
    }),
  );
  fireEvent.click(
    dialog.getByRole("button", { name: zh.common.actions.clearAll }),
  );
  expect(clear).toHaveBeenCalledTimes(1);
});
