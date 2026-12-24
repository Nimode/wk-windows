import { describe, expect, it } from "vite-plus/test";
import { isExecutableFilename } from "./is-executable-filename";

describe("isExecutableFilename", () => {
  it("flags programs, scripts and shortcuts in any case", () => {
    for (const name of [
      "setup.EXE",
      "invoice.pdf.js",
      "a.lnk",
      "x.ps1",
      "d.iso",
    ]) {
      expect(isExecutableFilename(name)).toBe(true);
    }
  });

  it("lets documents and images open normally", () => {
    for (const name of [
      "报价单.pdf",
      "photo.jpeg",
      "notes.txt",
      "README",
      "exe",
    ]) {
      expect(isExecutableFilename(name)).toBe(false);
    }
  });
});
