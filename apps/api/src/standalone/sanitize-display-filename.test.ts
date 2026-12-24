import { describe, expect, it } from "vite-plus/test";
import { sanitizeDisplayFilename } from "./sanitize-display-filename";

describe("sanitizeDisplayFilename", () => {
  it("keeps ordinary and Chinese names", () => {
    expect(sanitizeDisplayFilename("报价单 2024.pdf")).toBe("报价单 2024.pdf");
  });

  it("replaces separators and reserved characters", () => {
    expect(sanitizeDisplayFilename("..\\..\\evil:name?.txt")).toBe(
      ".._.._evil_name_.txt",
    );
    expect(sanitizeDisplayFilename("a/b\u0000c.txt")).toBe("a_b_c.txt");
  });

  it("never returns a dot segment or an empty name", () => {
    expect(sanitizeDisplayFilename("..")).toBe("附件文件");
    expect(sanitizeDisplayFilename("   ")).toBe("附件文件");
    expect(sanitizeDisplayFilename("report.pdf. . ")).toBe("report.pdf");
  });

  it("prefixes Windows reserved device names", () => {
    expect(sanitizeDisplayFilename("CON")).toBe("_CON");
    expect(sanitizeDisplayFilename("nul.txt")).toBe("_nul.txt");
  });

  it("shortens very long names but keeps the extension", () => {
    const result = sanitizeDisplayFilename(`${"长".repeat(300)}.docx`);
    expect(Array.from(result)).toHaveLength(150);
    expect(result.endsWith(".docx")).toBe(true);
  });
});
