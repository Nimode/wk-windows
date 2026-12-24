// Window commands for the WK Windows desktop shell (Tauri). The shell hides
// the native title bar, so the web app draws its own and drives the window
// through Tauri's IPC. Allowed commands are listed in
// apps/desktop/src-tauri/capabilities/local-web.json.

type TauriInternals = {
  invoke: (command: string, args?: Record<string, unknown>) => Promise<unknown>;
};

const WINDOW_LABEL = "main";

function getTauriInternals(): TauriInternals | null {
  if (typeof window === "undefined") return null;
  const internals = (
    window as unknown as { __TAURI_INTERNALS__?: TauriInternals }
  ).__TAURI_INTERNALS__;
  if (!internals || typeof internals.invoke !== "function") return null;
  return internals;
}

export function isDesktopShell(): boolean {
  return getTauriInternals() !== null;
}

/** Marks <html> so index.css can reserve room for the custom title bar. */
export function markDesktopShell(): void {
  if (isDesktopShell()) {
    document.documentElement.dataset.wkDesktop = "true";
  }
}

async function invokeWindow(command: string): Promise<unknown> {
  const internals = getTauriInternals();
  if (!internals) return undefined;
  return internals.invoke(`plugin:window|${command}`, { label: WINDOW_LABEL });
}

export function minimizeWindow(): Promise<unknown> {
  return invokeWindow("minimize");
}

export function toggleMaximizeWindow(): Promise<unknown> {
  return invokeWindow("toggle_maximize");
}

export function closeWindow(): Promise<unknown> {
  return invokeWindow("close");
}

export function startDraggingWindow(): Promise<unknown> {
  return invokeWindow("start_dragging");
}

export async function isWindowMaximized(): Promise<boolean> {
  return (await invokeWindow("is_maximized")) === true;
}
