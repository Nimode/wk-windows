import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createInstance } from "i18next";
import type { ComponentProps } from "react";
import { I18nextProvider } from "react-i18next";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import zh from "@i18n/zh-CN.json";
import { MailBatchBar } from "./mail-batch-bar";

afterEach(cleanup);

async function renderBar(props: Partial<ComponentProps<typeof MailBatchBar>>) {
  const i18n = createInstance();
  await i18n.init({ lng: "zh-CN", resources: { "zh-CN": zh } });
  const onAction = vi.fn();
  const onClear = vi.fn();
  render(
    <I18nextProvider i18n={i18n}>
      <MailBatchBar
        view="inbox"
        count={3}
        pending={false}
        onAction={onAction}
        onClear={onClear}
        {...props}
      />
    </I18nextProvider>,
  );
  return { onAction, onClear };
}

const button = (name: string) => screen.getByRole("button", { name });

describe("MailBatchBar", () => {
  it("offers the inbox actions with the selection count", async () => {
    const { onAction, onClear } = await renderBar({});

    expect(screen.getByText("已选 3 封")).toBeTruthy();
    for (const label of [
      zh.mail.actions.markRead,
      zh.mail.actions.markUnread,
      zh.mail.actions.star,
      zh.mail.actions.unstar,
      zh.mail.actions.delete,
    ]) {
      expect(button(label)).toBeTruthy();
    }
    expect(
      screen.queryByRole("button", { name: zh.mail.actions.restore }),
    ).toBeNull();

    fireEvent.click(button(zh.mail.actions.star));
    expect(onAction).toHaveBeenCalledWith("star");
    fireEvent.click(button(zh.mail.batch.clear));
    expect(onClear).toHaveBeenCalled();
  });

  it("offers restore and delete forever in the trash", async () => {
    const { onAction } = await renderBar({ view: "trash" });

    fireEvent.click(button(zh.mail.actions.deleteForever));
    expect(onAction).toHaveBeenCalledWith("deleteForever");
    expect(button(zh.mail.actions.restore)).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: zh.mail.actions.star }),
    ).toBeNull();
  });

  it("disables every action while one is running", async () => {
    await renderBar({ pending: true });

    expect(screen.getByRole("toolbar").getAttribute("aria-busy")).toBe("true");
    for (const element of screen.getAllByRole("button")) {
      expect((element as HTMLButtonElement).disabled).toBe(true);
    }
  });
});
