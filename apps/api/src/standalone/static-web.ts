import { createReadStream, existsSync, statSync } from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import type { Hono } from "hono";
import type { AppEnvironment } from "../api-environment";
import { getWebDistDir } from "./paths";

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".wasm": "application/wasm",
  ".txt": "text/plain; charset=utf-8",
};

function getMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  return MIME_TYPES[ext] || "application/octet-stream";
}

function resolveSafeStaticFile(rootDir: string, reqPath: string): string | null {
  let decodedPath = reqPath;
  try {
    decodedPath = decodeURIComponent(reqPath);
  } catch {
    return null;
  }

  const relative = decodedPath.replace(/^\/+/, "");
  if (!relative || relative.includes("\0")) return null;

  const resolvedRoot = path.resolve(rootDir);
  const resolvedTarget = path.resolve(resolvedRoot, relative);
  const rootWithSep = resolvedRoot.endsWith(path.sep)
    ? resolvedRoot
    : `${resolvedRoot}${path.sep}`;

  if (!resolvedTarget.startsWith(rootWithSep)) {
    return null;
  }

  if (!existsSync(resolvedTarget)) return null;
  const stat = statSync(resolvedTarget);
  if (!stat.isFile()) return null;

  return resolvedTarget;
}

export function registerStandaloneStaticWeb(app: Hono<AppEnvironment>): void {
  const webDistDir = getWebDistDir();
  if (!webDistDir) return;

  const indexHtmlPath = path.join(webDistDir, "index.html");
  if (!existsSync(indexHtmlPath)) return;

  app.get("*", (c, next) => {
    const reqPath = c.req.path;
    if (
      reqPath === "/api" ||
      reqPath.startsWith("/api/") ||
      reqPath.startsWith("/.well-known/")
    ) {
      return next();
    }

    const staticFile = resolveSafeStaticFile(webDistDir, reqPath);
    if (staticFile) {
      const stat = statSync(staticFile);
      const isHashedAsset = reqPath.startsWith("/assets/");
      const stream = Readable.toWeb(createReadStream(staticFile));
      return new Response(stream as unknown as BodyInit, {
        status: 200,
        headers: {
          "Content-Type": getMimeType(staticFile),
          "Content-Length": String(stat.size),
          "Cache-Control": isHashedAsset
            ? "public, max-age=31536000, immutable"
            : "no-cache",
        },
      });
    }

    const ext = path.extname(reqPath);
    if (ext && ext !== ".html") {
      return c.text("Not Found", 404);
    }

    const indexStat = statSync(indexHtmlPath);
    const indexStream = Readable.toWeb(createReadStream(indexHtmlPath));
    return new Response(indexStream as unknown as BodyInit, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Length": String(indexStat.size),
        "Cache-Control": "no-store",
      },
    });
  });
}
