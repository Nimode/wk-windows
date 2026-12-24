import { type MouseEvent, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { WindowControlButton } from "./window-control-button";
import {
  closeWindow,
  isWindowMaximized,
  minimizeWindow,
  startDraggingWindow,
  toggleMaximizeWindow,
} from "./window-controls";

const GLYPH_MINIMIZE = "\uE921";
const GLYPH_MAXIMIZE = "\uE922";
const GLYPH_RESTORE = "\uE923";
const GLYPH_CLOSE = "\uE8BB";

function ignoreFailure(promise: Promise<unknown>) {
  promise.catch(() => {});
}

// Replaces the native Windows title bar in the desktop shell. It uses the
// sidebar color so the bar and the sidebar read as one frame in both themes.
export function DesktopTitleBar() {
  const { t } = useTranslation();
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      isWindowMaximized()
        .then((value) => {
          if (active) setMaximized(value);
        })
        .catch(() => {});
    };
    refresh();
    window.addEventListener("resize", refresh);
    return () => {
      active = false;
      window.removeEventListener("resize", refresh);
    };
  }, []);

  const handleDragAreaMouseDown = (event: MouseEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    ignoreFailure(
      event.detail === 2 ? toggleMaximizeWindow() : startDraggingWindow(),
    );
  };

  return (
    <div className="fixed inset-x-0 top-0 z-[2147483000] flex h-(--wk-titlebar-height) select-none bg-sidebar">
      <div className="h-full flex-1" onMouseDown={handleDragAreaMouseDown} />
      <div className="flex h-full">
        <WindowControlButton
          label={t("common:desktopTitleBar.minimize")}
          glyph={GLYPH_MINIMIZE}
          onClick={() => ignoreFailure(minimizeWindow())}
        />
        <WindowControlButton
          label={
            maximized
              ? t("common:desktopTitleBar.restore")
              : t("common:desktopTitleBar.maximize")
          }
          glyph={maximized ? GLYPH_RESTORE : GLYPH_MAXIMIZE}
          onClick={() => ignoreFailure(toggleMaximizeWindow())}
        />
        <WindowControlButton
          label={t("common:desktopTitleBar.close")}
          glyph={GLYPH_CLOSE}
          onClick={() => ignoreFailure(closeWindow())}
          variant="close"
        />
      </div>
    </div>
  );
}
