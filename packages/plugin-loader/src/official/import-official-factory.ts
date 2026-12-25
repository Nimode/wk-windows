import { pathToFileURL } from "node:url";
import { resolveOfficialEntry } from "./resolve-official-entry.js";

export async function importOfficialFactory(
  packageName: string,
  baseDir: string,
): Promise<{ default?: unknown }> {
  return import(pathToFileURL(resolveOfficialEntry(baseDir, packageName)).href);
}
