import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { createInstance } from "i18next";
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
import { createVaultKeyMaterial } from "./crypto/vault-key-material";
import { isVaultUnlocked, lockVault } from "./session/vault-session";
import { VaultPanel } from "./vault-panel";

type KeyState = { configured: boolean; key: Record<string, unknown> | null };

const m = vi.hoisted(() => ({
  keyState: { configured: false, key: null } as KeyState,
  created: [] as unknown[],
}));

vi.mock("@/fetchers/vault/get-vault-key", () => ({
  default: async () => m.keyState,
}));
vi.mock("@/fetchers/vault/create-vault-key", () => ({
  default: async (body: Record<string, unknown>) => {
    m.created.push(body);
    m.keyState = { configured: true, key: { ...body, updatedAt: "now" } };
    return m.keyState;
  },
}));
vi.mock("@/fetchers/vault/list-vault-entries", () => ({
  default: async () => ({ items: [] }),
}));
vi.mock("@/hooks/queries/project/use-get-projects", () => ({
  default: () => ({ data: [] }),
}));
vi.mock("@/lib/toast", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

async function renderPanel() {
  const i18n = createInstance();
  await i18n.init({ lng: "zh-CN", resources: { "zh-CN": zh } });
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <I18nextProvider i18n={i18n}>
        <VaultPanel workspaceId="w1" />
      </I18nextProvider>
    </QueryClientProvider>,
  );
}

function type(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

beforeEach(() => {
  m.keyState = { configured: false, key: null };
  m.created = [];
});

afterEach(() => {
  cleanup();
  lockVault();
});

describe("VaultPanel", () => {
  it("sets up the vault, shows the recovery code once, then unlocks", async () => {
    await renderPanel();
    expect(await screen.findByText(zh.vault.setup.title)).toBeInTheDocument();

    type(zh.vault.fields.newPassword, "short");
    type(zh.vault.fields.confirmPassword, "short");
    fireEvent.click(
      screen.getByRole("button", { name: zh.vault.setup.submit }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("8");
    expect(m.created).toHaveLength(0);

    type(zh.vault.fields.newPassword, "correct horse battery");
    type(zh.vault.fields.confirmPassword, "correct horse battery");
    fireEvent.click(
      screen.getByRole("button", { name: zh.vault.setup.submit }),
    );

    expect(
      await screen.findByText(zh.vault.recovery.title, {}, { timeout: 5000 }),
    ).toBeInTheDocument();
    const code = screen.getByLabelText(zh.vault.recovery.codeLabel).textContent;
    expect(code).toMatch(/^([A-Z2-7]{4}-){5}[A-Z2-7]{4}$/);
    // Only ciphertext and the salt reach the server.
    const sent = JSON.stringify(m.created[0]);
    expect(sent).not.toContain("correct horse battery");
    expect(sent).not.toContain(code ?? "");
    expect(isVaultUnlocked()).toBe(false);

    const next = screen.getByRole("button", {
      name: zh.vault.recovery.continue,
    });
    expect(next).toBeDisabled();
    fireEvent.click(screen.getByRole("checkbox"));
    await waitFor(() => expect(next).toBeEnabled());
    fireEvent.click(next);

    expect(await screen.findByText(zh.vault.entries.empty)).toBeInTheDocument();
    expect(isVaultUnlocked()).toBe(true);
  });

  it("unlocks with the master password and returns to the lock form when locked", async () => {
    const { material } = await createVaultKeyMaterial("master-password", 1000);
    m.keyState = { configured: true, key: { ...material, updatedAt: "now" } };
    await renderPanel();
    expect(await screen.findByText(zh.vault.unlock.title)).toBeInTheDocument();

    type(zh.vault.fields.masterPassword, "wrong-password");
    fireEvent.click(
      screen.getByRole("button", { name: zh.vault.unlock.submit }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      zh.vault.unlock.wrong,
    );
    expect(isVaultUnlocked()).toBe(false);

    type(zh.vault.fields.masterPassword, "master-password");
    fireEvent.click(
      screen.getByRole("button", { name: zh.vault.unlock.submit }),
    );
    expect(await screen.findByText(zh.vault.entries.empty)).toBeInTheDocument();
    expect(isVaultUnlocked()).toBe(true);

    act(() => lockVault());
    expect(await screen.findByText(zh.vault.unlock.title)).toBeInTheDocument();
    expect(screen.queryByText(zh.vault.entries.empty)).toBeNull();
  });

  it("offers the recovery code reset from the lock form", async () => {
    const { material } = await createVaultKeyMaterial("master-password", 1000);
    m.keyState = { configured: true, key: { ...material, updatedAt: "now" } };
    await renderPanel();
    fireEvent.click(
      await screen.findByRole("button", {
        name: zh.vault.settings.resetWithRecovery,
      }),
    );
    expect(await screen.findByText(zh.vault.reset.title)).toBeInTheDocument();
    expect(screen.getByLabelText(zh.vault.reset.code)).toBeInTheDocument();
  });
});
