import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { createInstance } from "i18next";
import type { ReactNode } from "react";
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
import type { Notification } from "@/types/notification";
import { NotificationBell } from "./notification-bell";

const m = vi.hoisted(() => ({
  navigate: vi.fn(),
  markRead: vi.fn(),
  markAll: vi.fn(),
  notifications: [] as Notification[],
}));

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => m.navigate,
  Link: ({
    to,
    params,
    children,
    ...props
  }: {
    to: string;
    params?: { workspaceId: string };
    children?: ReactNode;
  }) => (
    <a href={to.replace("$workspaceId", params?.workspaceId ?? "")} {...props}>
      {children}
    </a>
  ),
}));
vi.mock("@/hooks/queries/workspace/use-active-workspace", () => ({
  default: () => ({ data: { id: "w1" } }),
}));
vi.mock("@/hooks/queries/notification/use-get-notifications", () => ({
  default: () => ({ data: m.notifications }),
}));
vi.mock("@/hooks/mutations/notification/use-mark-notification-as-read", () => ({
  default: () => ({ mutate: m.markRead }),
}));
vi.mock(
  "@/hooks/mutations/notification/use-mark-all-notifications-as-read",
  () => ({ default: () => ({ mutate: m.markAll }) }),
);

function reminder(id: string, isRead: boolean, title: string): Notification {
  return {
    id,
    userId: "u1",
    title: null,
    content: null,
    type: "task_overdue",
    eventData: { taskTitle: title },
    isRead,
    resourceId: "t1",
    resourceType: "task",
    createdAt: "2026-03-01T08:00:00.000Z",
    updatedAt: "2026-03-01T08:00:00.000Z",
  } as Notification;
}

async function renderBell() {
  const i18n = createInstance();
  await i18n.init({ lng: "zh-CN", resources: { "zh-CN": zh } });
  render(
    <I18nextProvider i18n={i18n}>
      <NotificationBell />
    </I18nextProvider>,
  );
}

beforeEach(() => {
  m.notifications = [
    reminder("n1", false, "交房租"),
    reminder("n2", false, "写周报"),
    reminder("n3", true, "买菜"),
  ];
  Object.defineProperty(Element.prototype, "getAnimations", {
    configurable: true,
    value: () => [],
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("NotificationBell", () => {
  it("shows the unread count on the bell", async () => {
    await renderBell();
    const bell = screen.getByRole("button", { name: "通知，2 条未读" });
    expect(
      within(bell).getByTestId("notification-bell-badge").textContent,
    ).toBe("2");
  });

  it("has no badge when everything is read", async () => {
    m.notifications = [reminder("n3", true, "买菜")];
    await renderBell();
    expect(screen.getByRole("button", { name: zh.notifications.bell.label }));
    expect(screen.queryByTestId("notification-bell-badge")).toBeNull();
  });

  it("lists recent notifications and opens one on the notifications page", async () => {
    await renderBell();
    fireEvent.click(screen.getByRole("button", { name: "通知，2 条未读" }));

    const item = await screen.findByText("交房租 已超过截止日期");
    expect(screen.getByText("买菜 已超过截止日期")).toBeTruthy();
    fireEvent.click(item);

    expect(m.markRead).toHaveBeenCalledWith("n1");
    expect(m.navigate).toHaveBeenCalledWith({
      to: "/dashboard/workspace/$workspaceId/inbox",
      params: { workspaceId: "w1" },
      search: { notification: "n1" },
    });
  });

  it("does not mark a read notification again", async () => {
    await renderBell();
    fireEvent.click(screen.getByRole("button", { name: "通知，2 条未读" }));
    fireEvent.click(await screen.findByText("买菜 已超过截止日期"));
    expect(m.markRead).not.toHaveBeenCalled();
  });

  it("marks all as read and links to the full page", async () => {
    await renderBell();
    fireEvent.click(screen.getByRole("button", { name: "通知，2 条未读" }));
    fireEvent.click(
      await screen.findByRole("button", {
        name: zh.common.actions.markAllRead,
      }),
    );
    expect(m.markAll).toHaveBeenCalledTimes(1);
    expect(
      screen
        .getByRole("link", { name: zh.notifications.bell.viewAll })
        .getAttribute("href"),
    ).toBe("/dashboard/workspace/w1/inbox");
  });
});
