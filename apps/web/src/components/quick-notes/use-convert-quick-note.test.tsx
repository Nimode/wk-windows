import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import type { QuickNote } from "@/types/quick-note";
import { useConvertQuickNote } from "./use-convert-quick-note";

const m = vi.hoisted(() => ({
  navigate: vi.fn(),
  createTask: vi.fn(),
  updateNote: vi.fn(),
  getColumns: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({ useNavigate: () => m.navigate }));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@/hooks/mutations/task/use-create-task", () => ({
  default: () => ({ mutateAsync: m.createTask }),
}));
vi.mock("@/hooks/mutations/quick-note/use-update-quick-note", () => ({
  default: () => ({ mutateAsync: m.updateNote }),
}));
vi.mock("@/fetchers/column/get-columns", () => ({ default: m.getColumns }));
vi.mock("@/lib/toast", () => ({
  toast: { success: m.success, error: m.error },
}));

const note: QuickNote = {
  id: "n1",
  content: "写周报\n本周进展",
  isDone: false,
  doneAt: null,
  convertedTaskId: null,
  convertedTask: null,
  sourceMail: null,
  createdAt: "2026-03-01T08:00:00.000Z",
  updatedAt: "2026-03-01T08:00:00.000Z",
};

const input = {
  note,
  workspaceId: "w1",
  projectId: "p1",
  title: "写周报",
  description: "本周进展",
};

function setup() {
  const client = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(useConvertQuickNote, { wrapper });
}

beforeEach(() => {
  for (const fn of Object.values(m)) fn.mockReset();
  m.getColumns.mockResolvedValue([
    { id: "c0", slug: "planned", isFinal: false },
    { id: "c1", slug: "to-do", isFinal: false },
    { id: "c2", slug: "done", isFinal: true },
  ]);
  m.createTask.mockResolvedValue({ id: "t9", projectId: "p1" });
  m.updateNote.mockResolvedValue({});
});
afterEach(cleanup);

describe("useConvertQuickNote", () => {
  it("creates the task in the first open column, then completes the note", async () => {
    const { result } = setup();
    let converted: boolean | undefined;
    await act(async () => {
      converted = await result.current.convert(input);
    });

    expect(converted).toBe(true);
    expect(m.createTask).toHaveBeenCalledWith({
      title: "写周报",
      description: "本周进展",
      projectId: "p1",
      status: "to-do",
      priority: "no-priority",
    });
    expect(m.updateNote).toHaveBeenCalledWith({
      id: "n1",
      changes: { isDone: true, convertedTaskId: "t9" },
    });

    const [message, options] = m.success.mock.calls[0] as [
      string,
      { action: { label: string; onClick: () => void } },
    ];
    expect(message).toBe("quickNotes:toast.converted");
    options.action.onClick();
    expect(m.navigate).toHaveBeenCalledWith({
      to: "/dashboard/workspace/$workspaceId/project/$projectId/task/$taskId",
      params: { workspaceId: "w1", projectId: "p1", taskId: "t9" },
    });
  });

  it("keeps the note open when the task cannot be created", async () => {
    m.createTask.mockRejectedValue(new Error("没有权限"));
    const { result } = setup();
    let converted: boolean | undefined;
    await act(async () => {
      converted = await result.current.convert(input);
    });

    expect(converted).toBe(false);
    expect(m.updateNote).not.toHaveBeenCalled();
    expect(m.error).toHaveBeenCalledWith("没有权限");
  });
});
