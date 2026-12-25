import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import {
  EMPTY_MAIL_SELECTION,
  selectAllState,
  selectMailRange,
  toggleMailSelection,
  visibleSelection,
} from "./mail-selection";
import { useMailSelection } from "./use-mail-selection";

const ids = ["a", "b", "c", "d", "e"];

describe("mail selection", () => {
  it("toggles single rows and remembers the anchor", () => {
    const one = toggleMailSelection(EMPTY_MAIL_SELECTION, "b");
    expect([...one.ids]).toEqual(["b"]);
    expect(one.anchorId).toBe("b");
    expect([...toggleMailSelection(one, "b").ids]).toEqual([]);
  });

  it("selects a range from the anchor in either direction", () => {
    const anchored = toggleMailSelection(EMPTY_MAIL_SELECTION, "b");
    expect(visibleSelection(selectMailRange(anchored, ids, "d"), ids)).toEqual([
      "b",
      "c",
      "d",
    ]);
    const fromEnd = toggleMailSelection(EMPTY_MAIL_SELECTION, "e");
    expect(visibleSelection(selectMailRange(fromEnd, ids, "c"), ids)).toEqual([
      "c",
      "d",
      "e",
    ]);
  });

  it("treats a range without an anchor as a toggle", () => {
    expect([...selectMailRange(EMPTY_MAIL_SELECTION, ids, "c").ids]).toEqual([
      "c",
    ]);
  });

  it("reports the select-all state", () => {
    expect(selectAllState(0, 5)).toBe("none");
    expect(selectAllState(2, 5)).toBe("some");
    expect(selectAllState(5, 5)).toBe("all");
    expect(selectAllState(0, 0)).toBe("none");
  });
});

describe("useMailSelection", () => {
  it("selects all loaded rows, then none", () => {
    const { result } = renderHook(() => useMailSelection(ids, "inbox"));

    act(() => result.current.select("a", "toggle"));
    expect(result.current.allState).toBe("some");
    act(() => result.current.toggleAll());
    expect(result.current.selectedIds).toEqual(ids);
    expect(result.current.allState).toBe("all");
    act(() => result.current.toggleAll());
    expect(result.current.hasSelection).toBe(false);
  });

  it("supports shift ranges and clearing", () => {
    const { result } = renderHook(() => useMailSelection(ids, "inbox"));

    act(() => result.current.select("b", "toggle"));
    act(() => result.current.select("d", "range"));
    expect(result.current.selectedIds).toEqual(["b", "c", "d"]);
    act(() => result.current.clear());
    expect(result.current.selectedIds).toEqual([]);
  });

  it("starts over when the view or a filter changes", () => {
    const { result, rerender } = renderHook(
      ({ key }) => useMailSelection(ids, key),
      { initialProps: { key: "inbox|all||false" } },
    );
    act(() => result.current.select("a", "toggle"));
    expect(result.current.hasSelection).toBe(true);

    rerender({ key: "trash|all||false" });
    expect(result.current.hasSelection).toBe(false);
  });

  it("drops rows that left the list", () => {
    const { result, rerender } = renderHook(
      ({ list }) => useMailSelection(list, "inbox"),
      { initialProps: { list: ids } },
    );
    act(() => result.current.select("a", "toggle"));
    act(() => result.current.select("b", "toggle"));

    rerender({ list: ["b", "c"] });
    expect(result.current.selectedIds).toEqual(["b"]);
    expect(result.current.allState).toBe("some");
  });
});
