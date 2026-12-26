import { useEffect, useRef, useState } from "react";
import { isDesktopShell } from "@/components/desktop-shell/window-controls";
import {
  type AutoTypeRequest,
  cancelAutoType,
  listenForAutoTypeRequests,
} from "./auto-type-bridge";
import { AutoTypeDialog } from "./auto-type-dialog";

/** Desktop shell only: answers the Ctrl+Alt+K auto-type hotkey. */
export function AutoTypeListener() {
  const [request, setRequest] = useState<AutoTypeRequest | null>(null);
  const current = useRef<AutoTypeRequest | null>(null);

  useEffect(() => {
    if (!isDesktopShell()) return;
    let unlisten: (() => void) | undefined;
    let disposed = false;
    void listenForAutoTypeRequests((next) => {
      // A newer press replaces the open request and its target window.
      if (current.current) void cancelAutoType(current.current.requestId);
      current.current = next;
      setRequest(next);
    }).then((stop) => {
      if (disposed) stop();
      else unlisten = stop;
    });
    return () => {
      disposed = true;
      unlisten?.();
    };
  }, []);

  if (!request) return null;
  return (
    <AutoTypeDialog
      key={request.requestId}
      request={request}
      onClose={(typed) => {
        if (!typed) void cancelAutoType(request.requestId);
        current.current = null;
        setRequest(null);
      }}
    />
  );
}
