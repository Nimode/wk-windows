import { describe, expect, it } from "vite-plus/test";
import { type ListedFolder, pickTrashFolder } from "./resolve-trash-folder";

function folder(
  path: string,
  extra: Partial<Omit<ListedFolder, "path">> = {},
): ListedFolder {
  return { path, flags: new Set(), ...extra };
}

describe("pickTrashFolder", () => {
  it("prefers the folder the server marks \\Trash", () => {
    expect(
      pickTrashFolder([
        folder("INBOX"),
        folder("Trash"),
        folder("Papierkorb", {
          flags: new Set(["\\HasNoChildren", "\\Trash"]),
        }),
      ]),
    ).toBe("Papierkorb");
    expect(
      pickTrashFolder([
        folder("Trash"),
        folder("Bin", { specialUse: "\\Trash", specialUseSource: "extension" }),
      ]),
    ).toBe("Bin");
  });

  it("falls back to provider folder names", () => {
    expect(pickTrashFolder([folder("INBOX"), folder("Deleted Messages")])).toBe(
      "Deleted Messages",
    );
    expect(pickTrashFolder([folder("INBOX"), folder("已删除")])).toBe("已删除");
    expect(pickTrashFolder([folder("[Gmail]"), folder("[Gmail]/Trash")])).toBe(
      "[Gmail]/Trash",
    );
    expect(pickTrashFolder([folder("[Google Mail]/Trash")])).toBe(
      "[Google Mail]/Trash",
    );
    expect(pickTrashFolder([folder("deleted items")])).toBe("deleted items");
    expect(pickTrashFolder([folder("Deleted"), folder("Trash")])).toBe("Trash");
  });

  it("uses imapflow's name guess last", () => {
    expect(
      pickTrashFolder([
        folder("Corbeille", {
          specialUse: "\\Trash",
          specialUseSource: "name",
        }),
      ]),
    ).toBe("Corbeille");
  });

  it("skips folders that cannot be selected", () => {
    expect(
      pickTrashFolder([
        folder("[Gmail]/Trash", { flags: new Set(["\\Noselect", "\\Trash"]) }),
      ]),
    ).toBeNull();
  });

  it("returns null when the account has no trash", () => {
    expect(pickTrashFolder([folder("INBOX"), folder("Sent")])).toBeNull();
  });
});
