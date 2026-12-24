import { describe, expect, it } from "vite-plus/test";
import { collectAttachments } from "./collect-attachments";

describe("collectAttachments", () => {
  it("lists attachment parts and skips the body", () => {
    expect(
      collectAttachments({
        type: "multipart/mixed",
        childNodes: [
          {
            part: "1",
            type: "multipart/alternative",
            childNodes: [
              { part: "1.1", type: "text/plain", size: 10 },
              { part: "1.2", type: "text/html", size: 20 },
            ],
          },
          {
            part: "2",
            type: "application/pdf",
            disposition: "attachment",
            dispositionParameters: { filename: "报价单.pdf" },
            size: 2048,
          },
          {
            part: "3",
            type: "IMAGE/PNG",
            parameters: { name: "photo.png" },
            size: 512,
          },
        ],
      }),
    ).toEqual([
      {
        partId: "2",
        filename: "报价单.pdf",
        contentType: "application/pdf",
        size: 2048,
      },
      {
        partId: "3",
        filename: "photo.png",
        contentType: "image/png",
        size: 512,
      },
    ]);
  });

  it("treats a text attachment as a file", () => {
    expect(
      collectAttachments({
        type: "multipart/mixed",
        childNodes: [
          { part: "1", type: "text/plain" },
          {
            part: "2",
            type: "text/plain",
            disposition: "attachment",
            dispositionParameters: { filename: "notes.txt" },
          },
        ],
      }),
    ).toMatchObject([{ partId: "2", filename: "notes.txt", size: 0 }]);
  });

  it("names forwarded messages and single-part attachments", () => {
    expect(
      collectAttachments({
        type: "multipart/mixed",
        childNodes: [
          { part: "1", type: "text/plain" },
          { part: "2", type: "message/rfc822", size: 300 },
        ],
      }),
    ).toMatchObject([{ partId: "2", filename: "message.eml" }]);
    expect(
      collectAttachments({
        type: "application/zip",
        disposition: "attachment",
        dispositionParameters: { filename: "a.zip" },
      }),
    ).toMatchObject([{ partId: "1", filename: "a.zip" }]);
  });

  it("returns nothing for plain mail", () => {
    expect(collectAttachments({ type: "text/plain" })).toEqual([]);
    expect(collectAttachments(undefined)).toEqual([]);
  });
});
