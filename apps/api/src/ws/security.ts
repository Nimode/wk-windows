import { HTTPException } from "hono/http-exception";
import type { WSContext } from "hono/ws";
import { isStandaloneDesktopMode } from "../standalone/paths";

export const MAX_WEBSOCKET_MESSAGE_BYTES = 64;

function isTrustedLoopbackOrTauriOrigin(origin: string): boolean {
  try {
    const url = new URL(origin);
    if (url.protocol === "tauri:") return true;
    if (
      (url.protocol === "http:" || url.protocol === "https:") &&
      (url.hostname === "127.0.0.1" ||
        url.hostname === "localhost" ||
        url.hostname === "tauri.localhost")
    ) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

export function assertWebSocketOrigin(headers: Headers) {
  const origin = headers.get("origin");
  if (origin === null) {
    if (
      isStandaloneDesktopMode() ||
      /^Bearer\s+\S+$/i.test(headers.get("authorization") ?? "") ||
      headers.get("x-api-key")?.trim()
    ) {
      return;
    }
  } else {
    if (isStandaloneDesktopMode() && isTrustedLoopbackOrTauriOrigin(origin)) {
      return;
    }

    const configured = [
      process.env.KANEO_CLIENT_URL,
      process.env.KANEO_API_URL,
      ...(process.env.CORS_ORIGINS ?? "").split(","),
    ];
    if (process.env.NODE_ENV !== "production") {
      if (!process.env.KANEO_CLIENT_URL)
        configured.push("http://localhost:5173");
      if (!process.env.KANEO_API_URL) configured.push("http://localhost:1337");
    }
    for (const value of configured) {
      if (!value?.trim()) continue;
      try {
        const url = new URL(value.trim());
        if (
          (url.protocol === "https:" || url.protocol === "http:") &&
          !url.username &&
          !url.password &&
          url.origin === origin
        ) {
          return;
        }
      } catch {
        // Invalid entries and wildcards do not grant access.
      }
    }
  }
  throw new HTTPException(403, { message: "WebSocket origin is not allowed" });
}

export function handleWebSocketMessage(
  evt: MessageEvent<unknown>,
  ws: WSContext,
) {
  if (typeof evt.data !== "string") {
    ws.close(1003, "Only text keepalives are supported");
    return;
  }
  if (
    evt.data.length > MAX_WEBSOCKET_MESSAGE_BYTES ||
    Buffer.byteLength(evt.data, "utf8") > MAX_WEBSOCKET_MESSAGE_BYTES
  ) {
    ws.close(1009, "Message too large");
    return;
  }
  if (evt.data !== '{"type":"ping"}') {
    ws.close(1008, "Unsupported message");
  }
}
