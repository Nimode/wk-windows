/// <reference types="vite/types/importMeta.d.ts" />

/**
 * Resolves the Hono client base URL from `VITE_API_URL` (or dynamic window origin in desktop build).
 */
export function resolveApiBaseUrl(viteApiUrl: string | undefined): string {
  const defaultOrigin =
    !viteApiUrl &&
    import.meta.env.PROD &&
    typeof window !== "undefined" &&
    window.location.origin.startsWith("http")
      ? window.location.origin
      : "http://localhost:1337";

  const raw = viteApiUrl || defaultOrigin;
  const baseUrl = raw.replace(/\/+$/, "");
  return baseUrl.endsWith("/api") ? baseUrl : `${baseUrl}/api`;
}
