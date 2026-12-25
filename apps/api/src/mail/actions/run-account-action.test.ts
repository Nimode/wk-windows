import { describe, expect, it } from "vite-plus/test";
import { createFakeImapClient, fakeFolder } from "../testing/fake-imap-client";
import type { FolderGroup } from "./group-targets";
import { runAccountAction } from "./run-account-action";

function group(
  folder: "inbox" | "trash",
  uidValidity: number,
  uids: number[],
): FolderGroup {
  return {
    folder,
    uidValidity,
    rows: uids.map((uid) => ({
      id: `${folder}-${uid}`,
      accountId: "acc",
      folder,
      uid,
      uidValidity,
      isRead: false,
      isFlagged: false,
    })),
  };
}

describe("runAccountAction", () => {
  it("sends one command per mailbox", async () => {
    const { client, calls } = createFakeImapClient({
      folders: {
        INBOX: fakeFolder(1, { 1: [], 2: [], 3: [] }),
        Trash: fakeFolder(2, { 7: [] }),
      },
    });

    const run = await runAccountAction(client, "star", "Trash", [
      group("inbox", 1, [1, 2, 3]),
      group("trash", 2, [7]),
    ]);

    expect(run.results.every((result) => result.ok)).toBe(true);
    expect(calls).toEqual([
      "SELECT INBOX",
      "STORE 1:3 +FLAGS \\Flagged",
      "SELECT Trash",
      "STORE 7 +FLAGS \\Flagged",
    ]);
  });

  it("fails only the group whose UIDVALIDITY changed", async () => {
    const { client } = createFakeImapClient({
      folders: {
        INBOX: fakeFolder(2, { 1: [] }),
        Trash: fakeFolder(5, { 7: [] }),
      },
    });

    const run = await runAccountAction(client, "markRead", "Trash", [
      group("inbox", 1, [1]),
      group("trash", 5, [7]),
    ]);

    expect(run.results.map((result) => result.ok)).toEqual([false, true]);
    expect(run.results[0]).toMatchObject({
      error: { code: "mailbox_changed" },
    });
  });

  it("discovers Trash before the first delete and moves there", async () => {
    const folders = {
      INBOX: fakeFolder(1, { 1: [] }),
      "Deleted Messages": fakeFolder(9),
    };
    const { client, calls } = createFakeImapClient({ folders });

    const run = await runAccountAction(client, "delete", null, [
      group("inbox", 1, [1]),
    ]);

    expect(run.trashPath).toBe("Deleted Messages");
    expect(calls).toContain("MOVE 1 Deleted Messages");
    expect(run.results[0]).toMatchObject({
      ok: true,
      moved: { uidValidity: 9 },
    });
  });

  it("re-discovers a renamed Trash once", async () => {
    const folders = {
      INBOX: fakeFolder(1, { 1: [] }),
      Bin: { ...fakeFolder(9), specialUse: "\\Trash" },
    };
    const { client, calls } = createFakeImapClient({ folders });

    const run = await runAccountAction(client, "delete", "Old Trash", [
      group("inbox", 1, [1]),
    ]);

    expect(calls).toEqual([
      "SELECT INBOX",
      "MOVE 1 Old Trash",
      "LIST",
      "SELECT INBOX",
      "MOVE 1 Bin",
    ]);
    expect(run).toMatchObject({ trashPath: "Bin", results: [{ ok: true }] });
  });

  it("refuses to delete without a Trash folder instead of expunging", async () => {
    const { client, calls } = createFakeImapClient({
      folders: { INBOX: fakeFolder(1, { 1: [] }) },
    });

    const run = await runAccountAction(client, "delete", null, [
      group("inbox", 1, [1]),
    ]);

    expect(run.results[0]).toMatchObject({
      ok: false,
      error: { code: "trash_unavailable" },
    });
    expect(calls).toEqual(["LIST"]);
  });

  it("restores to INBOX and expunges only in Trash", async () => {
    const folders = {
      INBOX: fakeFolder(1),
      Trash: fakeFolder(2, { 7: [], 8: [] }),
    };
    const { client, calls } = createFakeImapClient({ folders });

    await runAccountAction(client, "restore", "Trash", [
      group("trash", 2, [7]),
    ]);
    await runAccountAction(client, "deleteForever", "Trash", [
      group("trash", 2, [8]),
    ]);

    expect(calls).toEqual([
      "SELECT Trash",
      "MOVE 7 INBOX",
      "SELECT Trash",
      "EXPUNGE 8",
    ]);
    expect(folders.INBOX.messages.size).toBe(1);
    expect(folders.Trash.messages.size).toBe(0);
  });
});
