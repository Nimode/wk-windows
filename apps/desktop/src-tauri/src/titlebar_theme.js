// Keeps the native Windows title bar in step with the WK web theme. The web
// app marks <html> with "light" or "dark"; mirror that onto the window. When
// the user picks "system", hand control back to the OS (value null) so the
// webview's prefers-color-scheme keeps reporting the real system theme.
(function () {
  if (window.__WK_TITLEBAR_THEME__) return;
  window.__WK_TITLEBAR_THEME__ = true;

  // Only the bundled WK web app served by the local sidecar.
  if (location.protocol !== "http:" || location.hostname !== "127.0.0.1") {
    return;
  }

  var lastSent;

  function readThemeMode() {
    try {
      var raw = localStorage.getItem("user-preferences");
      var mode = raw && JSON.parse(raw).state.theme;
      return mode || "dark";
    } catch (_) {
      return "dark";
    }
  }

  function sync() {
    var classes = document.documentElement.classList;
    var applied = classes.contains("dark")
      ? "dark"
      : classes.contains("light")
        ? "light"
        : null;
    if (!applied) return;

    var value = readThemeMode() === "system" ? null : applied;
    if (value === lastSent) return;

    var ipc = window.__TAURI_INTERNALS__;
    if (!ipc || typeof ipc.invoke !== "function") return;

    lastSent = value;
    ipc
      .invoke("plugin:window|set_theme", { label: "main", value: value })
      .catch(function () {
        lastSent = undefined;
      });
  }

  function start() {
    sync();
    new MutationObserver(sync).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
