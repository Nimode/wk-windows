import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { createInstance } from "i18next";
import { I18nextProvider } from "react-i18next";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import zh from "@i18n/zh-CN.json";
import { Dialog, DialogPopup } from "@/components/ui/dialog";
import { AutoTypePicker } from "./auto-type-picker";

const m = vi.hoisted(() => ({
  performAutoType: vi.fn(async () => undefined),
  decrypt: vi.fn(async (id: string) => ({
    entry: { id, username: "alice", autoTypeSubmit: true },
    secret: { password: "pa55", notes: "", history: [] },
  })),
}));

const summary = (id: string, name: string, url: string | null) => ({
  id,
  name,
  url,
  workspaceId: "w1",
  projectId: null,
  category: "website",
  username: `${id}-user`,
  tags: [],
  autoTypeSubmit: false,
  createdAt: "",
  updatedAt: "",
});

vi.mock("@/fetchers/vault/list-vault-entries", () => ({
  default: async () => ({
    items: [
      summary("a", "Aliyun", "https://aliyun.com"),
      summary("g", "GitHub", "https://github.com"),
    ],
  }),
}));
vi.mock("./auto-type-bridge", () => ({
  performAutoType: m.performAutoType,
}));
vi.mock("../entries/use-decrypted-vault-entry", () => ({
  decryptVaultEntry: m.decrypt,
}));
vi.mock("@/lib/toast", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

async function renderPicker(onDone = vi.fn()) {
  const i18n = createInstance();
  await i18n.init({ lng: "zh-CN", resources: { "zh-CN": zh } });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <I18nextProvider i18n={i18n}>
        <Dialog open>
          <DialogPopup>
            <AutoTypePicker
              workspaceId="w1"
              requestId="r1"
              title="Sign in to GitHub - Google Chrome"
              onDone={onDone}
              onCancel={vi.fn()}
            />
          </DialogPopup>
        </Dialog>
      </I18nextProvider>
    </QueryClientProvider>,
  );
  return onDone;
}

describe("AutoTypePicker", () => {
  it("ranks the matching entry first but types nothing until confirmed", async () => {
    const onDone = await renderPicker();
    const radios = await screen.findAllByRole("radio");
    expect(radios.map((radio) => (radio as HTMLInputElement).value)).toEqual([
      "g",
      "a",
    ]);
    expect(radios.every((radio) => !(radio as HTMLInputElement).checked)).toBe(
      true,
    );

    const confirm = screen.getByRole("button", {
      name: "输入到：Sign in to GitHub - Google Chrome",
    });
    expect(confirm).toBeDisabled();
    fireEvent.click(confirm);
    expect(m.performAutoType).not.toHaveBeenCalled();

    fireEvent.click(radios[0] as HTMLElement);
    expect(confirm).toBeEnabled();
    fireEvent.click(confirm);

    await waitFor(() =>
      expect(m.performAutoType).toHaveBeenCalledWith({
        requestId: "r1",
        username: "alice",
        password: "pa55",
        submit: true,
      }),
    );
    expect(m.decrypt).toHaveBeenCalledWith("g");
    await waitFor(() => expect(onDone).toHaveBeenCalled());
  });
});
