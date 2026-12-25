import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { writeLastMailAccount } from "@/components/mail/last-mail-account";
import { SidebarMenu, SidebarProvider } from "@/components/ui/sidebar";
import { NavMail } from "./nav-mail";

const m = vi.hoisted(() => ({
  navigate: vi.fn(),
  accounts: [] as Array<{ id: string; label: string; inboxUnread: number }>,
  search: {} as Record<string, unknown>,
}));

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => m.navigate,
  useLocation: ({ select }: { select: (location: unknown) => unknown }) =>
    select({ search: m.search }),
  Link: ({
    to,
    params,
    search,
    children,
    ...props
  }: {
    to: string;
    params?: unknown;
    search?: { account?: string };
    children?: ReactNode;
  }) => (
    <a href={`${to}?account=${search?.account ?? ""}`} {...props}>
      {children}
    </a>
  ),
}));
vi.mock("@/lib/i18n", () => ({ i18n: { t: (key: string) => key } }));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));
vi.mock("@/components/providers/auth-provider/hooks/use-auth", () => ({
  default: () => ({ user: { id: "alice" } }),
}));
vi.mock("@/hooks/queries/mail/use-mail-accounts", () => ({
  default: () => ({ data: m.accounts }),
}));

const MAIL = "/dashboard/workspace/w1/mail";

function renderNav(pathname = MAIL, sidebarOpen = true) {
  return render(
    <SidebarProvider defaultOpen={sidebarOpen}>
      <SidebarMenu>
        <NavMail workspaceId="w1" pathname={pathname} />
      </SidebarMenu>
    </SidebarProvider>,
  );
}

const mailButton = () =>
  screen.getByRole("button", { name: /^navigation:sidebar\.mail\d*$/ });

beforeEach(() => {
  m.accounts = [
    { id: "work", label: "工作 QQ", inboxUnread: 12 },
    { id: "home", label: "家里 163", inboxUnread: 3 },
    { id: "news", label: "订阅", inboxUnread: 0 },
  ];
  m.search = {};
  Object.defineProperty(Element.prototype, "getAnimations", {
    configurable: true,
    value: () => [],
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  window.localStorage.clear();
});

describe("NavMail", () => {
  it("lists each mailbox in order with its own unread badge", () => {
    m.search = { account: "home" };
    renderNav();

    const links = screen.getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual([
      "工作 QQ12",
      "家里 1633",
      "订阅",
    ]);
    expect(links[0]?.getAttribute("href")).toBe(
      "/dashboard/workspace/$workspaceId/mail?account=work",
    );
    expect(links[1]?.getAttribute("aria-current")).toBe("page");
    expect(links[1]?.getAttribute("data-active")).toBe("true");
    expect(links[0]?.getAttribute("aria-current")).toBeNull();
    // The total moves to the sub-items while they are listed.
    expect(mailButton().textContent).toBe("navigation:sidebar.mail");
  });

  it("shows the total when collapsed and the list again when expanded", () => {
    renderNav();
    const toggle = screen.getByRole("button", {
      name: "navigation:sidebar.mailCollapse",
    });
    expect(toggle.getAttribute("aria-expanded")).toBe("true");

    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(toggle.getAttribute("aria-label")).toBe(
      "navigation:sidebar.mailExpand",
    );
    expect(mailButton().textContent).toContain("15");

    fireEvent.click(toggle);
    expect(screen.getAllByRole("link")).toHaveLength(3);
  });

  it("shows only the total in the icon-only sidebar", () => {
    renderNav(MAIL, false);

    expect(screen.queryAllByRole("link")).toHaveLength(0);
    expect(mailButton().textContent).toContain("15");
    expect(mailButton().getAttribute("data-active")).toBe("true");
  });

  it("opens the mailbox viewed last, or the first one", () => {
    writeLastMailAccount("alice", "home");
    renderNav("/dashboard/workspace/w1");
    fireEvent.click(mailButton());
    expect(m.navigate).toHaveBeenLastCalledWith(
      expect.objectContaining({ search: { account: "home" } }),
    );

    writeLastMailAccount("alice", "deleted");
    fireEvent.click(mailButton());
    expect(m.navigate).toHaveBeenLastCalledWith(
      expect.objectContaining({ search: { account: "work" } }),
    );
  });

  it("opens the empty mail page without accounts", () => {
    m.accounts = [];
    renderNav("/dashboard/workspace/w1");

    expect(
      screen.queryByRole("button", { name: "navigation:sidebar.mailCollapse" }),
    ).toBeNull();
    fireEvent.click(mailButton());
    expect(m.navigate).toHaveBeenCalledWith({
      to: "/dashboard/workspace/$workspaceId/mail",
      params: { workspaceId: "w1" },
      search: {},
    });
  });
});
