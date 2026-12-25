import type { InfiniteData } from "@tanstack/react-query";
import type { QuickNote, QuickNoteList } from "@/types/quick-note";

export type QuickNotePages = InfiniteData<QuickNoteList, unknown>;

function mapItems(
  data: QuickNotePages | undefined,
  update: (items: QuickNote[], pageIndex: number) => QuickNote[],
): QuickNotePages | undefined {
  if (!data) return data;
  return {
    ...data,
    pages: data.pages.map((page, index) => ({
      ...page,
      items: update(page.items, index),
    })),
  };
}

/** Puts a note at the top of the first loaded page. */
export function prependQuickNote(
  data: QuickNotePages | undefined,
  note: QuickNote,
) {
  return mapItems(data, (items, index) =>
    index === 0
      ? [note, ...items.filter((item) => item.id !== note.id)]
      : items,
  );
}

export function patchQuickNote(
  data: QuickNotePages | undefined,
  id: string,
  patch: Partial<QuickNote>,
) {
  return mapItems(data, (items) =>
    items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
  );
}

export function removeQuickNote(data: QuickNotePages | undefined, id: string) {
  return mapItems(data, (items) => items.filter((item) => item.id !== id));
}

export function clearQuickNotes(data: QuickNotePages | undefined) {
  if (!data) return data;
  return {
    pages: [{ items: [], nextOffset: null }],
    pageParams: data.pageParams.slice(0, 1),
  };
}

export function flattenQuickNotes(data: QuickNotePages | undefined) {
  return data?.pages.flatMap((page) => page.items) ?? [];
}
