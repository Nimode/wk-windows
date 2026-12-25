import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

type ExportTarget =
  | string
  | { [condition: string]: ExportTarget | null }
  | null;

function pickTarget(target: ExportTarget | undefined): string | null {
  if (!target) return null;
  if (typeof target === "string") return target;
  for (const condition of ["import", "default", "node"]) {
    const picked = pickTarget(target[condition]);
    if (picked) return picked;
  }
  return null;
}

/**
 * The main entry of `<baseDir>/node_modules/<packageName>`, read from its
 * package.json. A Bun single-file executable cannot resolve bare package
 * names from folders on disk, so the desktop app's bundled plugins are found
 * this way instead.
 */
function resolveFromPackageJson(
  baseDir: string,
  packageName: string,
): string | null {
  const root = join(baseDir, "node_modules", ...packageName.split("/"));
  let manifest: {
    exports?: ExportTarget | { ".": ExportTarget };
    main?: string;
  };
  try {
    manifest = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  } catch {
    return null;
  }
  const exportsField = manifest.exports;
  const rootExport =
    exportsField && typeof exportsField === "object" && "." in exportsField
      ? (exportsField as { ".": ExportTarget })["."]
      : (exportsField as ExportTarget | undefined);
  const entry = pickTarget(rootExport) ?? manifest.main ?? "index.js";
  return join(root, entry);
}

export function resolveOfficialEntry(
  baseDir: string,
  packageName: string,
): string {
  try {
    return createRequire(join(baseDir, "package.json")).resolve(packageName);
  } catch {
    const fallback = resolveFromPackageJson(baseDir, packageName);
    if (fallback) return fallback;
    throw new Error(`Cannot find package '${packageName}' from ${baseDir}.`);
  }
}
