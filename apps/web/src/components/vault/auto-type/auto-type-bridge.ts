import { getTauriInternals } from "@/components/desktop-shell/tauri-internals";
import { listenToShellEvent } from "@/components/desktop-shell/tauri-events";

/** Emitted by the shell when Ctrl+Alt+K is pressed in another window. */
export const AUTO_TYPE_EVENT = "wk://auto-type-request";

export type AutoTypeRequest = { requestId: string; title: string };

export function listenForAutoTypeRequests(
  handler: (request: AutoTypeRequest) => void,
) {
  return listenToShellEvent<AutoTypeRequest>(AUTO_TYPE_EVENT, handler);
}

/**
 * The shell focuses the window the hotkey was pressed in, checks it is still
 * in front, and types username, Tab, password (and Enter when `submit`).
 */
export async function performAutoType(input: {
  requestId: string;
  username: string;
  password: string;
  submit: boolean;
}) {
  const internals = getTauriInternals();
  if (!internals) throw new Error("Auto-type needs the WK desktop app");
  await internals.invoke("auto_type", { payload: input });
}

/** Forgets the target window when the user cancels. */
export function cancelAutoType(requestId: string) {
  return getTauriInternals()
    ?.invoke("cancel_auto_type", { requestId })
    .catch(() => undefined);
}
