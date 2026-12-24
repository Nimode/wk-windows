import { describe, expect, it } from "vite-plus/test";
import { formatAttachmentSize } from "./format-attachment-size";

describe("formatAttachmentSize", () => {
  it("scales base64 sizes back to file sizes", () => {
    expect(formatAttachmentSize(400)).toBe("300 B");
    expect(formatAttachmentSize(4096)).toBe("3 KB");
    expect(formatAttachmentSize(4 * 1024 * 1024)).toBe("3.0 MB");
  });
});
