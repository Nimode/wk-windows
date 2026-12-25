import { describe, expect, it } from "vite-plus/test";
import type { QuickNote } from "@/types/quick-note";
import {
  type QuickNotePages,
  clearQuickNotes,
  flattenQuickNotes,
  patchQuickNote,
  prependQuickNote,
  removeQuickNote,
} from "./quick-note-pages";

const note = (id: string, content = id): QuickNote => ({
  id,
  content,
  isDone: false,
  doneAt: null,
  convertedTaskId: null,
  convertedTask: null,
  sourceMail: null,
  createdAt: "2026-03-01T08:00:00.000Z",
  updatedAt: "2026-03-01T08:00:00.000Z",
});

const pages: QuickNotePages = {
  pages: [
    { items: [note("a"), note("b")], nextOffset: 2 },
    { items: [note("c")], nextOffset: null },
  ],
  pageParams: [0, 2],
};

describe("quick note page helpers", () => {
  it("prepends to the first page without duplicating", () => {
    const next = prependQuickNote(pages, note("b", "moved"));
    expect(flattenQuickNotes(next).map((item) => item.content)).toEqual([
      "moved",
      "a",
      "c",
    ]);
  });

  it("patches and removes across pages", () => {
    expect(
      flattenQuickNotes(patchQuickNote(pages, "c", { content: "edited" }))[2]
        ?.content,
    ).toBe("edited");
    expect(
      flattenQuickNotes(removeQuickNote(pages, "a")).map((item) => item.id),
    ).toEqual(["b", "c"]);
  });

  it("clears to one empty page", () => {
    expect(clearQuickNotes(pages)).toEqual({
      pages: [{ items: [], nextOffset: null }],
      pageParams: [0],
    });
  });

  it("leaves an unloaded list alone", () => {
    expect(prependQuickNote(undefined, note("a"))).toBeUndefined();
    expect(removeQuickNote(undefined, "a")).toBeUndefined();
    expect(clearQuickNotes(undefined)).toBeUndefined();
    expect(flattenQuickNotes(undefined)).toEqual([]);
  });
});
