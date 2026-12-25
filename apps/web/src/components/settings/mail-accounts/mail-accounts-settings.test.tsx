import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { mailQueryKeys } from "@/hooks/queries/mail/mail-query-keys";
import type { MailAccount } from "@/types/mail";
import { MailAccountsSettings } from "./mail-accounts-settings";

const m = vi.hoisted(() => ({
  list: vi.fn(),
  reorder: vi.fn(),
  error: vi.fn(),
}));

vi.mock("@/lib/i18n", () => ({ i18n: { t: (key: string) => key } }));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: { label?: string }) =>
      options?.label ? `${key}:${options.label}` : key,
  }),
}));
vi.mock("@/lib/toast", () => ({
  toast: { success: vi.fn(), error: m.error },
}));
vi.mock("@/fetchers/mail/list-mail-accounts", () => ({ default: m.list }));
vi.mock("@/fetchers/mail/reorder-mail-accounts", () => ({
  default: m.reorder,
}));
vi.mock("./mail-account-dialog", () => ({ MailAccountDialog: () => null }));

function account(id: string, label: string): MailAccount {
  return {
    id,
    label,
    email: `${id}@qq.com`,
    provider: "qq",
    host: "imap.qq.com",
    port: 993,
    secure: true,
    username: `${id}@qq.com`,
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
    inboxUnread: 0,
  };
}

const WORK = account("work", "Work");
const HOME = account("home", "Home");
const NEWS = account("news", "News");
const ROW_TOP: Record<string, number> = { work: 0, home: 60, news: 120 };

let queryClient: QueryClient;

function renderSettings() {
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <MailAccountsSettings />
    </QueryClientProvider>,
  );
}

const rowLabels = () =>
  screen
    .getAllByRole("button", { name: /^mail:accounts\.dragAria:/ })
    .map((handle) => handle.getAttribute("aria-label")?.split(":").at(-1));

async function chooseFromMenu(label: string, item: string) {
  fireEvent.click(
    screen.getByRole("button", { name: `mail:accounts.actions:${label}` }),
  );
  return screen.findByRole("menuitem", { name: item });
}

beforeEach(() => {
  m.list.mockResolvedValue([WORK, HOME, NEWS]);
  Object.defineProperty(Element.prototype, "getAnimations", {
    configurable: true,
    value: () => [],
  });
  // jsdom has no layout; give each row a place so keyboard moves can measure.
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
    function (this: Element) {
      const ids = Object.keys(ROW_TOP).filter((key) =>
        this.textContent?.includes(`${key}@qq.com`),
      );
      // One row, or the list around them (which bounds the drag).
      const top = ids.length === 1 ? (ROW_TOP[ids[0] ?? ""] ?? 0) : 0;
      const height = ids.length === 1 ? 56 : 180;
      return {
        x: 0,
        y: top,
        top,
        left: 0,
        right: 400,
        bottom: top + height,
        width: 400,
        height,
        toJSON: () => ({}),
      } as DOMRect;
    },
  );
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe("MailAccountsSettings reorder", () => {
  it("moves an account from its actions menu and shows the order at once", async () => {
    let finish: (value: unknown) => void = () => {};
    m.reorder.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    renderSettings();
    await screen.findByText("Home");

    fireEvent.click(await chooseFromMenu("Home", "mail:accounts.moveUp"));

    // Shown while the save is still pending.
    await waitFor(() => expect(rowLabels()).toEqual(["Home", "Work", "News"]));
    expect(m.reorder).toHaveBeenCalledWith(["home", "work", "news"]);
    expect(
      queryClient
        .getQueryData<MailAccount[]>(mailQueryKeys.accounts)
        ?.map((item) => item.id),
    ).toEqual(["home", "work", "news"]);

    m.list.mockResolvedValue([HOME, WORK, NEWS]);
    await act(async () => finish([HOME, WORK, NEWS]));
    // The list is refetched so the sidebar follows the saved order.
    await waitFor(() => expect(m.list).toHaveBeenCalledTimes(2));
  });

  it("cannot move the first account up or the last one down", async () => {
    renderSettings();
    await screen.findByText("Work");

    const up = await chooseFromMenu("Work", "mail:accounts.moveUp");
    expect(
      up.getAttribute("aria-disabled") ?? up.getAttribute("data-disabled"),
    ).not.toBeNull();
    fireEvent.keyDown(up, { key: "Escape" });

    const down = await chooseFromMenu("News", "mail:accounts.moveDown");
    expect(
      down.getAttribute("aria-disabled") ?? down.getAttribute("data-disabled"),
    ).not.toBeNull();
    fireEvent.click(down);
    expect(m.reorder).not.toHaveBeenCalled();
  });

  it("puts the old order back when saving fails", async () => {
    m.reorder.mockRejectedValue(new Error("Every mail account must be listed"));
    renderSettings();
    await screen.findByText("Home");

    fireEvent.click(await chooseFromMenu("News", "mail:accounts.moveUp"));

    await waitFor(() =>
      expect(m.error).toHaveBeenCalledWith("Every mail account must be listed"),
    );
    expect(rowLabels()).toEqual(["Work", "Home", "News"]);
  });

  it("moves an account with the keyboard on its drag handle", async () => {
    m.reorder.mockResolvedValue([HOME, WORK, NEWS]);
    renderSettings();
    await screen.findByText("Work");

    const handle = screen.getByRole("button", {
      name: "mail:accounts.dragAria:Work",
    });
    const tick = () =>
      act(() => new Promise((resolve) => setTimeout(resolve, 60)));
    handle.focus();
    fireEvent.keyDown(handle, { code: "Space", key: " " });
    await tick();
    fireEvent.keyDown(handle, { code: "ArrowDown", key: "ArrowDown" });
    await tick();
    m.list.mockResolvedValue([HOME, WORK, NEWS]);
    fireEvent.keyDown(handle, { code: "Space", key: " " });
    await waitFor(() =>
      expect(m.reorder).toHaveBeenCalledWith(["home", "work", "news"]),
    );
    await waitFor(() => expect(rowLabels()).toEqual(["Home", "Work", "News"]));
  });
});
