import type { InfiniteData } from "@tanstack/react-query";
import { describe, expect, it } from "vite-plus/test";
import type { MailMessagePage, MailMessageSummary } from "@/types/mail";
import { applyActionToPages } from "./apply-mail-action-to-list";

function message(
  id: string,
  overrides: Partial<MailMessageSummary> = {},
): MailMessageSummary {
  return {
    id,
    accountId: "acc",
    folder: "inbox",
    subject: id,
    fromName: null,
    fromAddress: null,
    sentAt: "2026-03-01T00:00:00.000Z",
    snippet: "",
    hasAttachments: false,
    isRead: false,
    isFlagged: false,
    ...overrides,
  };
}

function pages(...items: MailMessageSummary[]): InfiniteData<MailMessagePage> {
  return {
    pages: [{ items, nextOffset: null }],
    pageParams: [0],
  };
}

const ids = (data: InfiniteData<MailMessagePage>) =>
  data.pages.flatMap((page) => page.items.map((item) => item.id));

describe("applyActionToPages", () => {
  it("updates flags in place", () => {
    const result = applyActionToPages(
      pages(message("a"), message("b")),
      new Set(["a"]),
      "markRead",
      "inbox",
    );
    expect(result.pages[0]?.items.map((item) => item.isRead)).toEqual([
      true,
      false,
    ]);
  });

  it("removes mail that leaves the view", () => {
    const inbox = pages(message("a"), message("b", { isFlagged: true }));
    expect(
      ids(applyActionToPages(inbox, new Set(["a"]), "delete", "inbox")),
    ).toEqual(["b"]);
    expect(
      ids(applyActionToPages(inbox, new Set(["b"]), "unstar", "starred")),
    ).toEqual(["a"]);

    const trash = pages(
      message("t1", { folder: "trash" }),
      message("t2", { folder: "trash" }),
    );
    expect(
      ids(applyActionToPages(trash, new Set(["t1"]), "restore", "trash")),
    ).toEqual(["t2"]);
    expect(
      ids(applyActionToPages(trash, new Set(["t2"]), "deleteForever", "trash")),
    ).toEqual(["t1"]);
  });

  it("keeps rows marked read under the unread filter until the next fetch", () => {
    expect(
      ids(
        applyActionToPages(
          pages(message("a")),
          new Set(["a"]),
          "markRead",
          "inbox",
        ),
      ),
    ).toEqual(["a"]);
  });
});
