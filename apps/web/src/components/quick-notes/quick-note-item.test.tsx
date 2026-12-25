import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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
import type { QuickNote } from "@/types/quick-note";
import { QuickNoteItem } from "./quick-note-item";

const m = vi.hoisted(() => ({ update: vi.fn(), remove: vi.fn() }));

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    to,
    params,
    search,
    children,
    ...props
  }: {
    to: string;
    params: Record<string, string>;
    search?: Record<string, string>;
    children?: ReactNode;
  }) => {
    const path = to.replace(/\$(\w+)/g, (_, key: string) => params[key] ?? "");
    const query = search ? `?${new URLSearchParams(search)}` : "";
    return (
      <a href={`${path}${query}`} {...props}>
        {children}
      </a>
    );
  },
}));
vi.mock("@/hooks/mutations/quick-note/use-update-quick-note", () => ({
  default: () => ({ mutate: m.update }),
}));
vi.mock("@/hooks/mutations/quick-note/use-delete-quick-note", () => ({
  default: () => ({ mutate: m.remove }),
}));

const base: QuickNote = {
  id: "n1",
  content: "邮件：发票\n发件人：财务",
  isDone: false,
  doneAt: null,
  convertedTaskId: null,
  convertedTask: null,
  sourceMail: null,
  createdAt: "2026-03-01T08:00:00.000Z",
  updatedAt: "2026-03-01T08:00:00.000Z",
};

async function renderItem(note: QuickNote, onConvert = vi.fn()) {
  const i18n = createInstance();
  await i18n.init({ lng: "zh-CN", resources: { "zh-CN": zh } });
  render(
    <I18nextProvider i18n={i18n}>
      <ul>
        <QuickNoteItem note={note} workspaceId="w1" onConvert={onConvert} />
      </ul>
    </I18nextProvider>,
  );
  return onConvert;
}

beforeEach(() => {
  m.update.mockReset();
  m.remove.mockReset();
});
afterEach(cleanup);

describe("QuickNoteItem", () => {
  it("links to the mail it came from", async () => {
    await renderItem({
      ...base,
      sourceMail: {
        id: "m1",
        accountId: "acc",
        subject: "发票",
        fromName: "财务",
        fromAddress: null,
      },
    });
    expect(
      screen
        .getByRole("link", { name: zh.quickNotes.item.fromMail })
        .getAttribute("href"),
    ).toBe("/dashboard/workspace/w1/mail?account=acc&message=m1");
  });

  it("completes, converts, edits and deletes an open note", async () => {
    const onConvert = await renderItem(base);
    fireEvent.click(
      screen.getByRole("checkbox", { name: zh.quickNotes.item.complete }),
    );
    expect(m.update).toHaveBeenCalledWith({
      id: "n1",
      changes: { isDone: true },
    });

    fireEvent.click(
      screen.getByRole("button", { name: zh.quickNotes.item.convert }),
    );
    expect(onConvert).toHaveBeenCalledWith(base);

    fireEvent.click(
      screen.getByRole("button", { name: zh.quickNotes.item.edit }),
    );
    const editor = screen.getByRole("textbox", {
      name: zh.quickNotes.item.editLabel,
    });
    fireEvent.change(editor, { target: { value: "改过了" } });
    fireEvent.keyDown(editor, { key: "Enter" });
    expect(m.update).toHaveBeenLastCalledWith({
      id: "n1",
      changes: { content: "改过了" },
    });

    fireEvent.click(
      screen.getByRole("button", { name: zh.quickNotes.item.delete }),
    );
    expect(m.remove).toHaveBeenCalledWith("n1");
  });

  it("offers restore and the task link on a converted note", async () => {
    await renderItem({
      ...base,
      isDone: true,
      doneAt: "2026-03-02T08:00:00.000Z",
      convertedTaskId: "t1",
      convertedTask: {
        id: "t1",
        title: "发票",
        projectId: "p1",
        workspaceId: "w1",
      },
    });
    expect(
      screen
        .getByRole("link", { name: zh.quickNotes.item.convertedTask })
        .getAttribute("href"),
    ).toBe("/dashboard/workspace/w1/project/p1/task/t1");
    expect(
      screen.queryByRole("button", { name: zh.quickNotes.item.convert }),
    ).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: zh.quickNotes.item.restore }),
    );
    expect(m.update).toHaveBeenCalledWith({
      id: "n1",
      changes: { isDone: false },
    });
  });
});
