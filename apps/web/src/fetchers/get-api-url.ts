export function getApiUrl(path: string) {
  const fallbackOrigin =
    import.meta.env.PROD &&
    typeof window !== "undefined" &&
    window.location.origin.startsWith("http")
      ? window.location.origin
      : "http://localhost:1337";

  const trimmedBase = (import.meta.env.VITE_API_URL || fallbackOrigin).replace(
    /\/+$/,
    "",
  );
  const apiUrl = trimmedBase.endsWith("/api")
    ? trimmedBase
    : `${trimmedBase}/api`;
  const normalizedPath = `/${path.replace(/^\/+/, "")}`;

  return `${apiUrl}${normalizedPath}`;
}
