import { describe, expect, it } from "vite-plus/test";
import { parseFetchedMessage } from "./parse-message";

function rawMessage(headers: string[], body: Buffer | string): Buffer {
  return Buffer.concat([
    Buffer.from(`${headers.join("\r\n")}\r\n\r\n`, "ascii"),
    typeof body === "string" ? Buffer.from(body, "utf8") : body,
  ]);
}

describe("parseFetchedMessage", () => {
  it("decodes GBK subjects and gb2312 bodies", async () => {
    // "测试" in GBK is B2 E2 CA D4.
    const source = rawMessage(
      [
        "From: =?GBK?B?suLK1A==?= <sender@163.com>",
        "To: me@qq.com",
        "Subject: =?GBK?B?suLK1A==?=",
        "Date: Tue, 3 Mar 2026 08:00:00 +0800",
        "Message-ID: <abc@163.com>",
        "Content-Type: text/plain; charset=gb2312",
        "Content-Transfer-Encoding: 8bit",
      ],
      Buffer.from([0xb2, 0xe2, 0xca, 0xd4]),
    );

    const record = await parseFetchedMessage({ uid: 9 }, source);

    expect(record).toMatchObject({
      uid: 9,
      messageId: "<abc@163.com>",
      subject: "测试",
      fromName: "测试",
      fromAddress: "sender@163.com",
      toAddresses: [{ name: null, address: "me@qq.com" }],
      sentAt: new Date("2026-03-03T00:00:00.000Z"),
      snippet: "测试",
      html: null,
      oversized: false,
    });
  });

  it("sanitizes the HTML body and derives the snippet from it", async () => {
    const source = rawMessage(
      [
        "From: a@example.com",
        "Subject: Hello",
        "Content-Type: text/html; charset=utf-8",
      ],
      '<p onclick="x()">Hello <b>there</b></p><script>alert(1)</script>',
    );

    const record = await parseFetchedMessage({ uid: 1 }, source);

    expect(record.html).toBe("<p>Hello <b>there</b></p>");
    expect(record.snippet).toBe("Hello there");
  });

  it("keeps only the envelope of an oversized message", async () => {
    const record = await parseFetchedMessage(
      {
        uid: 4,
        envelope: {
          subject: "Huge",
          from: [{ name: "Big", address: "big@example.com" }],
          date: new Date("2026-03-01T00:00:00.000Z"),
        },
        bodyStructure: {
          type: "multipart/mixed",
          childNodes: [
            { part: "1", type: "text/plain" },
            {
              part: "2",
              type: "video/mp4",
              disposition: "attachment",
              dispositionParameters: { filename: "clip.mp4" },
              size: 90_000_000,
            },
          ],
        },
      },
      null,
    );

    expect(record).toMatchObject({
      subject: "Huge",
      fromName: "Big",
      oversized: true,
      html: null,
      text: null,
      attachments: [{ partId: "2", filename: "clip.mp4" }],
    });
  });
});
