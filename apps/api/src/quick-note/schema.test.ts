import { describe, expect, it } from "vite-plus/test";
import { QUICK_NOTE_MAX_LENGTH } from "./limits";
import {
  createQuickNoteBody,
  listQuickNotesQuery,
  updateQuickNoteBody,
} from "./schema";

describe("quick note request schemas", () => {
  it("trims the text and keeps inner line breaks", () => {
    expect(createQuickNoteBody.parse({ content: "  a\nb  " })).toEqual({
      content: "a\nb",
    });
  });

  it("rejects empty and overlong text", () => {
    expect(createQuickNoteBody.safeParse({ content: "   " }).success).toBe(
      false,
    );
    expect(
      createQuickNoteBody.safeParse({
        content: "x".repeat(QUICK_NOTE_MAX_LENGTH + 1),
      }).success,
    ).toBe(false);
    expect(
      createQuickNoteBody.safeParse({
        content: "x".repeat(QUICK_NOTE_MAX_LENGTH),
      }).success,
    ).toBe(true);
  });

  it("needs at least one change and allows unlinking a task", () => {
    expect(updateQuickNoteBody.safeParse({}).success).toBe(false);
    expect(updateQuickNoteBody.parse({ convertedTaskId: null })).toEqual({
      convertedTaskId: null,
    });
  });

  it("defaults the list to the first page of open notes", () => {
    expect(listQuickNotesQuery.parse({})).toEqual({
      status: "open",
      limit: 50,
      offset: 0,
    });
    expect(listQuickNotesQuery.safeParse({ status: "all" }).success).toBe(
      false,
    );
  });
});
