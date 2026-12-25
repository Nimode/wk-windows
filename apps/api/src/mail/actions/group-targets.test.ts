import { describe, expect, it } from "vite-plus/test";
import { type ActionRow, groupActionTargets } from "./group-targets";

function row(
  id: string,
  accountId: string,
  folder: "inbox" | "trash",
  uid: number,
  uidValidity = 1,
): ActionRow {
  return {
    id,
    accountId,
    folder,
    uid,
    uidValidity,
    isRead: false,
    isFlagged: false,
  };
}

describe("groupActionTargets", () => {
  it("groups per account, then per mailbox", () => {
    const groups = groupActionTargets([
      row("a", "acc1", "inbox", 1),
      row("b", "acc2", "inbox", 5),
      row("c", "acc1", "trash", 9),
      row("d", "acc1", "inbox", 2),
    ]);

    expect(
      groups.map((group) => ({
        accountId: group.accountId,
        folders: group.folders.map((folder) => ({
          folder: folder.folder,
          uids: folder.rows.map((entry) => entry.uid),
        })),
      })),
    ).toEqual([
      {
        accountId: "acc1",
        folders: [
          { folder: "inbox", uids: [1, 2] },
          { folder: "trash", uids: [9] },
        ],
      },
      { accountId: "acc2", folders: [{ folder: "inbox", uids: [5] }] },
    ]);
  });

  it("keeps rows of an older UIDVALIDITY apart", () => {
    const [account] = groupActionTargets([
      row("a", "acc1", "inbox", 1, 7),
      row("b", "acc1", "inbox", 2, 8),
    ]);
    expect(account?.folders.map((folder) => folder.uidValidity)).toEqual([
      7, 8,
    ]);
  });
});
