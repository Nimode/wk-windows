import { describe, expect, it } from "vite-plus/test";
import { captureKeyAction } from "./capture-key-action";

const key = (value: string, shiftKey = false, composing = false) =>
  captureKeyAction({ key: value, shiftKey, composing });

describe("captureKeyAction", () => {
  it("saves on Enter and leaves Shift+Enter to add a line", () => {
    expect(key("Enter")).toBe("save");
    expect(key("Enter", true)).toBeNull();
  });

  it("clears on Escape", () => {
    expect(key("Escape")).toBe("clear");
  });

  it("ignores keys while an IME is composing", () => {
    expect(key("Enter", false, true)).toBeNull();
    expect(key("Escape", false, true)).toBeNull();
  });

  it("ignores other keys", () => {
    expect(key("a")).toBeNull();
  });
});
