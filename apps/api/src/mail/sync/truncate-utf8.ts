export type TruncatedText = { value: string; truncated: boolean };

/**
 * Cuts a string to at most `maxBytes` UTF-8 bytes without splitting a
 * character.
 */
export function truncateUtf8(value: string, maxBytes: number): TruncatedText {
  // Every UTF-16 unit encodes to at most 3 bytes, so short strings fit.
  if (value.length * 3 <= maxBytes) return { value, truncated: false };

  const bytes = Buffer.from(value, "utf8");
  if (bytes.length <= maxBytes) return { value, truncated: false };

  let end = maxBytes;
  // Step back over continuation bytes (10xxxxxx) to a character boundary.
  while (end > 0 && ((bytes[end] ?? 0) & 0xc0) === 0x80) end -= 1;

  return { value: bytes.subarray(0, end).toString("utf8"), truncated: true };
}
