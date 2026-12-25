import { useCallback, useMemo, useState } from "react";
import {
  EMPTY_MAIL_SELECTION,
  type MailSelection,
  selectAllMail,
  selectAllState,
  selectMailRange,
  toggleMailSelection,
  visibleSelection,
} from "./mail-selection";

export type MailSelectionGesture = "toggle" | "range";

/**
 * Multi-select over the loaded rows. `resetKey` names the current view and
 * filters; when it changes the selection starts empty again.
 */
export function useMailSelection(
  orderedIds: readonly string[],
  resetKey: string,
) {
  const [state, setState] = useState<{
    key: string;
    selection: MailSelection;
  }>({ key: resetKey, selection: EMPTY_MAIL_SELECTION });
  // Reset during render, so a changed view never shows the old selection.
  const selection =
    state.key === resetKey ? state.selection : EMPTY_MAIL_SELECTION;
  if (state.key !== resetKey) {
    setState({ key: resetKey, selection: EMPTY_MAIL_SELECTION });
  }

  const selectedIds = useMemo(
    () => visibleSelection(selection, orderedIds),
    [selection, orderedIds],
  );
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const update = useCallback(
    (next: (current: MailSelection) => MailSelection) =>
      setState((current) => ({
        key: resetKey,
        selection: next(
          current.key === resetKey ? current.selection : EMPTY_MAIL_SELECTION,
        ),
      })),
    [resetKey],
  );

  const select = useCallback(
    (id: string, gesture: MailSelectionGesture) =>
      update((current) =>
        gesture === "range"
          ? selectMailRange(current, orderedIds, id)
          : toggleMailSelection(current, id),
      ),
    [update, orderedIds],
  );

  const allState = selectAllState(selectedIds.length, orderedIds.length);

  const toggleAll = useCallback(
    () =>
      update(() =>
        allState === "all" ? EMPTY_MAIL_SELECTION : selectAllMail(orderedIds),
      ),
    [update, allState, orderedIds],
  );

  const clear = useCallback(() => update(() => EMPTY_MAIL_SELECTION), [update]);

  return {
    selectedIds,
    isSelected: (id: string) => selectedSet.has(id),
    hasSelection: selectedIds.length > 0,
    allState,
    select,
    toggleAll,
    clear,
  };
}
