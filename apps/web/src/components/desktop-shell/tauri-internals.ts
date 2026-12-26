// The WK Windows desktop shell (Tauri) injects `__TAURI_INTERNALS__` into the
// page. The web app talks to the shell through it without bundling
// @tauri-apps/api. What the page may call is listed in
// apps/desktop/src-tauri/capabilities/local-web.json.

export type TauriInternals = {
  invoke: (command: string, args?: Record<string, unknown>) => Promise<unknown>;
  transformCallback?: (
    callback: (payload: unknown) => void,
    once?: boolean,
  ) => number;
};

export function getTauriInternals(): TauriInternals | null {
  if (typeof window === "undefined") return null;
  const internals = (
    window as unknown as { __TAURI_INTERNALS__?: TauriInternals }
  ).__TAURI_INTERNALS__;
  if (!internals || typeof internals.invoke !== "function") return null;
  return internals;
}
