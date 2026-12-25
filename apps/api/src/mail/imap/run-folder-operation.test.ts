import { describe, expect, it } from "vite-plus/test";
import { createFakeImapClient, fakeFolder } from "../testing/fake-imap-client";
import { runFolderOperation } from "./run-folder-operation";

describe("runFolderOperation", () => {
  it("sets a flag on every UID in one command", async () => {
    const folders = { INBOX: fakeFolder(7, { 1: [], 2: [], 3: [], 9: [] }) };
    const { client, calls } = createFakeImapClient({ folders });

    await runFolderOperation(
      client,
      { path: "INBOX", uidValidity: 7, uids: [3, 1, 2, 9] },
      { kind: "flag", flag: "\\Seen", add: true },
    );

    expect(calls).toEqual(["SELECT INBOX", "STORE 1:3,9 +FLAGS \\Seen"]);
    expect(folders.INBOX.messages.get(9)?.flags.has("\\Seen")).toBe(true);
  });

  it("refuses to touch a mailbox whose UIDVALIDITY changed", async () => {
    const folders = { INBOX: fakeFolder(8, { 1: [] }) };
    const { client, calls } = createFakeImapClient({ folders });

    await expect(
      runFolderOperation(
        client,
        { path: "INBOX", uidValidity: 7, uids: [1] },
        { kind: "flag", flag: "\\Flagged", add: true },
      ),
    ).rejects.toMatchObject({ mailCode: "mailbox_changed" });
    expect(calls).toEqual(["SELECT INBOX"]);
    expect(folders.INBOX.messages.get(1)?.flags.size).toBe(0);
  });

  it("returns the COPYUID map of a move", async () => {
    const folders = {
      INBOX: fakeFolder(7, { 4: [], 5: [] }),
      Trash: fakeFolder(30, { 10: [] }),
    };
    const { client } = createFakeImapClient({ folders });

    const result = await runFolderOperation(
      client,
      { path: "INBOX", uidValidity: 7, uids: [4, 5] },
      { kind: "move", destination: "Trash" },
    );

    expect(result.moved?.uidValidity).toBe(30);
    expect([...(result.moved?.uidMap ?? [])]).toEqual([
      [4, 11],
      [5, 12],
    ]);
  });

  it("reports a rejected command", async () => {
    const { client } = createFakeImapClient({
      folders: { Trash: fakeFolder(30, { 1: [] }) },
      failOn: new Set(["expunge"]),
    });

    await expect(
      runFolderOperation(
        client,
        { path: "Trash", uidValidity: 30, uids: [1] },
        { kind: "expunge" },
      ),
    ).rejects.toMatchObject({ mailCode: "command_failed" });
  });

  it("never expunges without UIDPLUS, which would erase other messages", async () => {
    const { client, calls } = createFakeImapClient({
      folders: { Trash: fakeFolder(30, { 1: [], 2: ["\\Deleted"] }) },
      uidplus: false,
    });

    await expect(
      runFolderOperation(
        client,
        { path: "Trash", uidValidity: 30, uids: [1] },
        { kind: "expunge" },
      ),
    ).rejects.toMatchObject({ mailCode: "command_failed" });
    expect(calls.some((call) => call.includes("expunge"))).toBe(false);
  });
});
