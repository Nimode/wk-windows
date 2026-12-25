export type MailSelection = {
  ids: ReadonlySet<string>;
  /** Where a Shift range starts: the last row toggled on its own. */
  anchorId: string | null;
};

export type MailSelectAllState = "none" | "some" | "all";

export const EMPTY_MAIL_SELECTION: MailSelection = {
  ids: new Set(),
  anchorId: null,
};

export function toggleMailSelection(
  selection: MailSelection,
  id: string,
): MailSelection {
  const ids = new Set(selection.ids);
  if (ids.has(id)) ids.delete(id);
  else ids.add(id);
  return { ids, anchorId: id };
}

/**
 * Shift-click: adds every row from the anchor to `id`, in list order. With
 * no anchor still loaded it behaves like a toggle.
 */
export function selectMailRange(
  selection: MailSelection,
  orderedIds: readonly string[],
  id: string,
): MailSelection {
  const from = selection.anchorId ? orderedIds.indexOf(selection.anchorId) : -1;
  const to = orderedIds.indexOf(id);
  if (from < 0 || to < 0) return toggleMailSelection(selection, id);

  const ids = new Set(selection.ids);
  const [start, end] = from < to ? [from, to] : [to, from];
  for (const rangeId of orderedIds.slice(start, end + 1)) ids.add(rangeId);
  return { ids, anchorId: selection.anchorId };
}

export function selectAllMail(orderedIds: readonly string[]): MailSelection {
  return { ids: new Set(orderedIds), anchorId: null };
}

/** Selected ids that are still in the list, in list order. */
export function visibleSelection(
  selection: MailSelection,
  orderedIds: readonly string[],
): string[] {
  return orderedIds.filter((id) => selection.ids.has(id));
}

export function selectAllState(
  selectedCount: number,
  loadedCount: number,
): MailSelectAllState {
  if (selectedCount === 0 || loadedCount === 0) return "none";
  return selectedCount >= loadedCount ? "all" : "some";
}
