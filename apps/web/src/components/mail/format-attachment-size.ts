/**
 * Attachment sizes come from the server's BODYSTRUCTURE, which counts
 * encoded bytes; base64 makes that about 4/3 of the file, so scale back.
 */
export function formatAttachmentSize(encodedBytes: number): string {
  const bytes = Math.round((encodedBytes * 3) / 4);
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
