import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createInstance } from "i18next";
import { I18nextProvider } from "react-i18next";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import zh from "@i18n/zh-CN.json";
import { SidebarProvider } from "@/components/ui/sidebar";
import {
  isVaultUnlocked,
  lockVault,
  unlockVaultSession,
} from "@/components/vault/session/vault-session";
import { NavSecondary } from "./nav-secondary";

const m = vi.hoisted(() => ({
  navigate: vi.fn(),
  signOut: vi.fn(async () => undefined),
}));

vi.mock("@tanstack/react-router", () => ({ useNavigate: () => m.navigate }));
vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ clear: vi.fn() }),
}));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));
vi.mock("@/lib/auth-client", () => ({ authClient: { signOut: m.signOut } }));

afterEach(() => {
  cleanup();
  lockVault();
});

describe("NavSecondary", () => {
  it("locks the vault when the screen is locked", async () => {
    const i18n = createInstance();
    await i18n.init({ lng: "zh-CN", resources: { "zh-CN": zh } });
    render(
      <I18nextProvider i18n={i18n}>
        <SidebarProvider>
          <NavSecondary />
        </SidebarProvider>
      </I18nextProvider>,
    );
    unlockVaultSession({} as CryptoKey);
    fireEvent.click(screen.getByRole("button", { name: "锁定屏幕" }));
    expect(isVaultUnlocked()).toBe(false);
    expect(m.signOut).toHaveBeenCalled();
  });
});
