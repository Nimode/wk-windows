import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { quickNoteQueryKeys } from "@/hooks/queries/quick-note/quick-note-query-keys";
import {
  type QuickNotePages,
  flattenQuickNotes,
} from "@/hooks/queries/quick-note/quick-note-pages";
import type { QuickNote } from "@/types/quick-note";
import useCreateQuickNote from "./use-create-quick-note";
import useDeleteQuickNote from "./use-delete-quick-note";
import useUpdateQuickNote from "./use-update-quick-note";

const m = vi.hoisted(() => ({
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  toastError: vi.fn(),
}));
vi.mock("@/fetchers/quick-note/create-quick-note", () => ({
  default: m.create,
}));
vi.mock("@/fetchers/quick-note/update-quick-note", () => ({
  default: m.update,
}));
vi.mock("@/fetchers/quick-note/delete-quick-note", () => ({
  default: m.remove,
}));
vi.mock("@/lib/toast", () => ({ toast: { error: m.toastError } }));
vi.mock("i18next", () => ({ default: { t: (key: string) => key } }));

const note = (id: string, overrides: Partial<QuickNote> = {}): QuickNote => ({
  id,
  content: id,
  isDone: false,
  doneAt: null,
  convertedTaskId: null,
  convertedTask: null,
  sourceMail: null,
  createdAt: "2026-03-01T08:00:00.000Z",
  updatedAt: "2026-03-01T08:00:00.000Z",
  ...overrides,
});

const pages = (...items: QuickNote[]): QuickNotePages => ({
  pages: [{ items, nextOffset: null }],
  pageParams: [0],
});

function setup<T>(hook: () => T) {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });
  client.setQueryData(
    quickNoteQueryKeys.list("open"),
    pages(note("a"), note("b")),
  );
  client.setQueryData(
    quickNoteQueryKeys.list("done"),
    pages(note("d", { isDone: true })),
  );
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const ids = (status: "open" | "done") =>
    flattenQuickNotes(
      client.getQueryData<QuickNotePages>(quickNoteQueryKeys.list(status)),
    ).map((item) => item.id);
  return { client, ids, ...renderHook(hook, { wrapper }) };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

beforeEach(() => {
  for (const fn of Object.values(m)) fn.mockReset();
});
afterEach(cleanup);

describe("quick note optimistic updates", () => {
  it("shows a new note at once and swaps in the saved one", async () => {
    const saved = deferred<QuickNote>();
    m.create.mockReturnValue(saved.promise);
    const { result, ids } = setup(useCreateQuickNote);

    act(() => result.current.mutate({ content: "  new  " }));
    await waitFor(() => expect(ids("open")).toHaveLength(3));
    expect(ids("open")[0]).toMatch(/^pending-/);

    await act(async () => saved.resolve(note("server")));
    await waitFor(() => expect(ids("open")).toEqual(["server", "a", "b"]));
  });

  it("removes the pending note and reports a failed save", async () => {
    m.create.mockRejectedValue(new Error("offline"));
    const { result, ids } = setup(useCreateQuickNote);

    act(() => result.current.mutate({ content: "lost" }));
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(ids("open")).toEqual(["a", "b"]);
    expect(m.toastError).toHaveBeenCalledWith("quickNotes:toast.saveFailed");
  });

  it("moves a completed note out of the open list and back on failure", async () => {
    const answer = deferred<QuickNote>();
    m.update.mockReturnValue(answer.promise);
    const { result, ids } = setup(useUpdateQuickNote);

    act(() => result.current.mutate({ id: "a", changes: { isDone: true } }));
    await waitFor(() => expect(ids("open")).toEqual(["b"]));
    expect(ids("done")).toEqual(["d"]);

    await act(async () => answer.reject(new Error("refused")));
    await waitFor(() => expect(ids("open")).toEqual(["a", "b"]));
    expect(m.toastError).toHaveBeenCalledWith("quickNotes:toast.updateFailed");
  });

  it("edits text in place and rolls it back on failure", async () => {
    const answer = deferred<QuickNote>();
    m.update.mockReturnValue(answer.promise);
    const { result, client } = setup(useUpdateQuickNote);
    const content = () =>
      flattenQuickNotes(
        client.getQueryData<QuickNotePages>(quickNoteQueryKeys.list("open")),
      )[0]?.content;

    act(() =>
      result.current.mutate({ id: "a", changes: { content: "edited" } }),
    );
    await waitFor(() => expect(content()).toBe("edited"));
    await act(async () => answer.reject(new Error("refused")));
    await waitFor(() => expect(content()).toBe("a"));
  });

  it("deletes at once and restores on failure", async () => {
    const answer = deferred<{ deleted: number }>();
    m.remove.mockReturnValue(answer.promise);
    const { result, ids } = setup(useDeleteQuickNote);

    act(() => result.current.mutate("b"));
    await waitFor(() => expect(ids("open")).toEqual(["a"]));
    await act(async () => answer.reject(new Error("refused")));
    await waitFor(() => expect(ids("open")).toEqual(["a", "b"]));
    expect(m.toastError).toHaveBeenCalledWith("quickNotes:toast.deleteFailed");
  });
});
