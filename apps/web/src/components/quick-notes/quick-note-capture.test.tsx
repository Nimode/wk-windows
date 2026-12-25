import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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
import { QuickNoteCapture } from "./quick-note-capture";

const m = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock("@/hooks/mutations/quick-note/use-create-quick-note", () => ({
  default: () => ({ mutate: m.create }),
}));

async function renderCapture() {
  const i18n = createInstance();
  await i18n.init({ lng: "zh-CN", resources: { "zh-CN": zh } });
  render(
    <I18nextProvider i18n={i18n}>
      <QuickNoteCapture />
    </I18nextProvider>,
  );
  return screen.getByRole("textbox", {
    name: zh.quickNotes.capture.label,
  }) as HTMLTextAreaElement;
}

beforeEach(() => m.create.mockReset());
afterEach(cleanup);

describe("QuickNoteCapture", () => {
  it("is focused when the page opens", async () => {
    const box = await renderCapture();
    expect(document.activeElement).toBe(box);
    expect(box).toHaveAccessibleDescription(zh.quickNotes.capture.hint);
  });

  it("saves the trimmed text on Enter and empties the box", async () => {
    const box = await renderCapture();
    fireEvent.change(box, { target: { value: "  买牛奶\n记得低脂  " } });
    fireEvent.keyDown(box, { key: "Enter" });

    expect(m.create).toHaveBeenCalledTimes(1);
    expect(m.create.mock.calls[0]?.[0]).toEqual({
      content: "买牛奶\n记得低脂",
    });
    expect(box.value).toBe("");
  });

  it("puts the text back when the save fails", async () => {
    const box = await renderCapture();
    fireEvent.change(box, { target: { value: "重要的事" } });
    fireEvent.keyDown(box, { key: "Enter" });
    const options = m.create.mock.calls[0]?.[1] as { onError: () => void };
    const { onError } = options;
    onError();
    expect(await screen.findByDisplayValue("重要的事")).toBe(box);
  });

  it("keeps Shift+Enter for a new line", async () => {
    const box = await renderCapture();
    fireEvent.change(box, { target: { value: "第一行" } });
    const event = fireEvent.keyDown(box, { key: "Enter", shiftKey: true });

    expect(event).toBe(true);
    expect(m.create).not.toHaveBeenCalled();
    expect(box.value).toBe("第一行");
  });

  it("does not save while an IME is composing", async () => {
    const box = await renderCapture();
    fireEvent.change(box, { target: { value: "ni" } });
    fireEvent.keyDown(box, { key: "Enter", isComposing: true });
    expect(m.create).not.toHaveBeenCalled();
  });

  it("clears on Esc and never saves an empty note", async () => {
    const box = await renderCapture();
    fireEvent.change(box, { target: { value: "算了" } });
    fireEvent.keyDown(box, { key: "Escape" });
    expect(box.value).toBe("");

    fireEvent.change(box, { target: { value: "   " } });
    fireEvent.keyDown(box, { key: "Enter" });
    expect(m.create).not.toHaveBeenCalled();
  });
});
