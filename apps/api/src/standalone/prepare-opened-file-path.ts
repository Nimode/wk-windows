import fs from "node:fs/promises";
import path from "node:path";
import { getOpenedAssetsDir } from "./paths";
import { sanitizeDisplayFilename } from "./sanitize-display-filename";

/**
 * A path under the opened-files folder that keeps the file's display name.
 * Each `slot` gets its own folder so equal names never overwrite each other.
 */
export async function prepareOpenedFilePath(
  slot: string,
  filename: string,
): Promise<string> {
  const slotDir = path.join(
    getOpenedAssetsDir(),
    sanitizeDisplayFilename(slot),
  );
  await fs.mkdir(slotDir, { recursive: true });
  return path.join(slotDir, sanitizeDisplayFilename(filename));
}
