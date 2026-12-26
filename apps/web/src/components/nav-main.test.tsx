import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createInstance } from "i18next";
import { I18nextProvider } from "react-i18next";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import zh from "@i18n/zh-CN.json";
import { SidebarProvider } from "@/components/ui/sidebar";
import { NavMain } from "./nav-main";

const m = vi.hoisted(() => ({ navigate: vi.fn() }));

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => m.navigate,
  useLocation: ({ select }: { select: (location: unknown) => unknown }) =>
    select({ pathname: "/dashboard/workspace/w1" }),
}));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));
vi.mock("@/hooks/queries/workspace/use-active-workspace", () => ({
  default: () => ({ data: { id: "w1" } }),
}));
vi.mock("@/hooks/queries/task/use-get-assigned-tasks", () => ({
  default: () => ({ data: { total: 0 } }),
}));
vi.mock("@/components/nav-mail/nav-mail", () => ({ NavMail: () => null }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("NavMain", () => {
  it("offers quick notes where the inbox used to be", async () => {
    const i18n = createInstance();
    await i18n.init({ lng: "zh-CN", resources: { "zh-CN": zh } });
    render(
      <I18nextProvider i18n={i18n}>
        <SidebarProvider>
          <NavMain />
        </SidebarProvider>
      </I18nextProvider>,
    );

    const labels = screen
      .getAllByRole("button")
      .map((button) => button.textContent);
    expect(labels).toEqual(["首页", "随手记", "资产管理", "我的任务"]);
    expect(screen.queryByText("收件箱")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "随手记" }));
    expect(m.navigate).toHaveBeenCalledWith({
      to: "/dashboard/workspace/w1/quick-notes",
    });

    fireEvent.click(screen.getByRole("button", { name: "资产管理" }));
    expect(m.navigate).toHaveBeenCalledWith({
      to: "/dashboard/workspace/w1/assets",
    });
  });
});
