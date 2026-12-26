import { getTauriInternals } from "@/components/desktop-shell/tauri-internals";
import { getExternalWebUrl, openExternalWebUrl } from "@/lib/external-url";

/**
 * In the desktop shell the system default browser opens the address (the
 * shell accepts only http and https); in a browser it opens a new tab.
 */
export async function openEntryUrl(value: string) {
  const url = getExternalWebUrl(value);
  if (!url) return;
  const internals = getTauriInternals();
  if (internals) {
    await internals.invoke("open_external_url", { url });
    return;
  }
  openExternalWebUrl(url);
}
