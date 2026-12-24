const FALLBACK_FILENAME = "附件文件";
const MAX_FILENAME_LENGTH = 150;
// Windows refuses these as file names, with or without an extension.
const RESERVED_WINDOWS_NAME = /^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i;

function limitLength(filename: string): string {
  const chars = Array.from(filename);
  if (chars.length <= MAX_FILENAME_LENGTH) return filename;

  const dot = filename.lastIndexOf(".");
  const extension =
    dot > 0 && filename.length - dot <= 16 ? filename.slice(dot) : "";
  const keep = MAX_FILENAME_LENGTH - Array.from(extension).length;
  return chars.slice(0, keep).join("") + extension;
}

/**
 * Makes a user- or sender-supplied name safe to use as one path segment on
 * Windows, macOS and Linux. Separators and reserved characters become "_".
 */
export function sanitizeDisplayFilename(filename: string): string {
  const cleaned = filename
    .normalize("NFC")
    // oxlint-disable-next-line no-control-regex -- control characters are what this strips
    .replace(/[<>:"/\\|?*\x00-\x1F\x7F]+/g, "_")
    .trim()
    // Windows drops trailing dots and spaces, and "." / ".." are not files.
    .replace(/[. ]+$/, "");

  if (!cleaned) return FALLBACK_FILENAME;
  if (RESERVED_WINDOWS_NAME.test(cleaned)) return `_${limitLength(cleaned)}`;
  return limitLength(cleaned);
}
