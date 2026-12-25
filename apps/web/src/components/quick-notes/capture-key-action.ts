type CaptureKey = {
  key: string;
  shiftKey: boolean;
  /** An IME is composing; its Enter confirms a candidate, not the note. */
  composing: boolean;
};

/** Enter saves, Shift+Enter adds a line (the default), Esc clears. */
export function captureKeyAction({
  key,
  shiftKey,
  composing,
}: CaptureKey): "save" | "clear" | null {
  if (composing) return null;
  if (key === "Enter" && !shiftKey) return "save";
  if (key === "Escape") return "clear";
  return null;
}
