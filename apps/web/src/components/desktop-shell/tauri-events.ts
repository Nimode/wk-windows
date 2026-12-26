import { getTauriInternals } from "./tauri-internals";

type TauriEvent<T> = { event: string; id: number; payload: T };

type EventPluginInternals = {
  unregisterListener?: (event: string, eventId: number) => void;
};

/**
 * Same calls as `listen()` in @tauri-apps/api/event. Resolves to an
 * unsubscribe function, or to a no-op outside the desktop shell.
 */
export async function listenToShellEvent<T>(
  event: string,
  handler: (payload: T) => void,
): Promise<() => void> {
  const internals = getTauriInternals();
  if (!internals?.transformCallback) return () => undefined;
  const callback = internals.transformCallback((message) => {
    handler((message as TauriEvent<T>).payload);
  });
  const eventId = (await internals.invoke("plugin:event|listen", {
    event,
    target: { kind: "Any" },
    handler: callback,
  })) as number;
  return () => {
    (
      window as unknown as {
        __TAURI_EVENT_PLUGIN_INTERNALS__?: EventPluginInternals;
      }
    ).__TAURI_EVENT_PLUGIN_INTERNALS__?.unregisterListener?.(event, eventId);
    void internals.invoke("plugin:event|unlisten", { event, eventId });
  };
}
