import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vite-plus/test";
import { resolveOfficialEntry } from "./resolve-official-entry.js";

const dirs: string[] = [];

function pluginsDir(manifest: object): string {
  const base = mkdtempSync(join(tmpdir(), "wk-plugins-"));
  dirs.push(base);
  const root = join(base, "node_modules", "@kaneo", "gantt");
  mkdirSync(join(root, "dist"), { recursive: true });
  writeFileSync(join(root, "package.json"), JSON.stringify(manifest));
  writeFileSync(join(root, "dist", "index.js"), "export default 1;");
  return base;
}

afterEach(() => {
  for (const dir of dirs.splice(0))
    rmSync(dir, { recursive: true, force: true });
});

describe("resolveOfficialEntry", () => {
  it("finds a package's root export in <base>/node_modules", () => {
    const base = pluginsDir({
      name: "@kaneo/gantt",
      exports: {
        ".": { types: "./dist/index.d.ts", default: "./dist/index.js" },
      },
    });
    expect(resolveOfficialEntry(base, "@kaneo/gantt")).toBe(
      join(base, "node_modules", "@kaneo", "gantt", "dist", "index.js"),
    );
  });

  it("reports a package that is not there", () => {
    const base = pluginsDir({ name: "@kaneo/gantt", main: "dist/index.js" });
    expect(() => resolveOfficialEntry(base, "@kaneo/missing")).toThrow(
      "Cannot find package '@kaneo/missing'",
    );
  });
});
