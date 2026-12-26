export const CLIPBOARD_CLEAR_MS = 30_000;

type ClipboardLike = Pick<Clipboard, "writeText" | "readText">;

let pendingClear: ReturnType<typeof setTimeout> | undefined;

/** Copies plain values such as a username; nothing is cleared later. */
export function copyText(
  value: string,
  clipboard: ClipboardLike = navigator.clipboard,
) {
  return clipboard.writeText(value);
}

/**
 * Copies a password and clears the clipboard after 30 s if it still holds
 * that value. When the browser does not let us read the clipboard, it is only
 * cleared while WK has focus, so text copied in another app is left alone.
 * A newer copy replaces the pending clear.
 */
export async function copySecret(
  value: string,
  {
    clipboard = navigator.clipboard,
    doc = document,
    clearAfterMs = CLIPBOARD_CLEAR_MS,
  }: { clipboard?: ClipboardLike; doc?: Document; clearAfterMs?: number } = {},
) {
  await clipboard.writeText(value);
  clearTimeout(pendingClear);
  pendingClear = setTimeout(() => {
    pendingClear = undefined;
    void clearIfUnchanged(value, clipboard, doc);
  }, clearAfterMs);
}

async function clearIfUnchanged(
  value: string,
  clipboard: ClipboardLike,
  doc: Document,
) {
  let current: string;
  try {
    current = await clipboard.readText();
  } catch {
    if (doc.hasFocus()) await clipboard.writeText("").catch(() => undefined);
    return;
  }
  if (current === value) await clipboard.writeText("").catch(() => undefined);
}
