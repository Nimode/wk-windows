import type { FetchMessageObject, ListResponse } from "imapflow";
import type { MailImapClient } from "../imap/mail-imap-client";

type FakeMessage = { flags: Set<string>; modseq: number };

export type FakeFolder = {
  uidValidity: number;
  uidNext: number;
  messages: Map<number, FakeMessage>;
  specialUse?: string;
};

type FakeOptions = {
  folders: Record<string, FakeFolder>;
  /** Report COPYUID on MOVE (UIDPLUS). */
  copyUid?: boolean;
  /** Advertise UIDPLUS (UID EXPUNGE). Defaults to true. */
  uidplus?: boolean;
  condstore?: boolean;
  failOn?: ReadonlySet<string>;
};

/** Expands "1:3,7" (and "n:*") against the UIDs a folder holds. */
function expand(range: string, existing: Iterable<number>): number[] {
  const known = [...existing];
  const max = Math.max(0, ...known);
  const result = new Set<number>();
  for (const part of range.split(",")) {
    const [from, to] = part.split(":");
    const start = Number(from);
    const end = to === undefined ? start : to === "*" ? max : Number(to);
    const low = Math.min(start, end);
    const high = Math.max(start, end);
    for (const uid of known) if (uid >= low && uid <= high) result.add(uid);
  }
  return [...result].sort((a, b) => a - b);
}

export function fakeFolder(
  uidValidity: number,
  messages: Record<number, string[]> = {},
): FakeFolder {
  const entries = Object.entries(messages).map(
    ([uid, flags]) =>
      [Number(uid), { flags: new Set(flags), modseq: 1 }] as const,
  );
  return {
    uidValidity,
    uidNext: Math.max(0, ...entries.map(([uid]) => uid)) + 1,
    messages: new Map(entries),
  };
}

/** A tiny in-memory IMAP server behind the MailImapClient surface. */
export function createFakeImapClient(options: FakeOptions) {
  const calls: string[] = [];
  let selected: string | null = null;
  const highestModseq = (folder: FakeFolder) =>
    Math.max(1, ...[...folder.messages.values()].map((m) => m.modseq));

  const folderOf = () => {
    const folder = selected ? options.folders[selected] : undefined;
    if (!folder) throw new Error("No mailbox selected");
    return folder;
  };
  const failing = (name: string) => options.failOn?.has(name) ?? false;
  const touch = (message: FakeMessage) => {
    message.modseq = highestModseq(folderOf()) + 1;
  };

  const client = {
    get mailbox() {
      const folder = selected ? options.folders[selected] : undefined;
      if (!folder) return false;
      return {
        path: selected,
        uidValidity: BigInt(folder.uidValidity),
        uidNext: folder.uidNext,
        exists: folder.messages.size,
        highestModseq: options.condstore
          ? BigInt(highestModseq(folder))
          : undefined,
        flags: new Set<string>(),
        delimiter: "/",
      };
    },
    usable: true,
    capabilities: new Map<string, boolean>(
      options.uidplus === false ? [] : [["UIDPLUS", true]],
    ),
    enabled: new Set(options.condstore ? ["CONDSTORE"] : []),
    async getMailboxLock(path: string, lockOptions?: { readOnly?: boolean }) {
      if (!options.folders[path]) {
        throw Object.assign(new Error(`Mailbox ${path} does not exist`), {
          mailboxMissing: true,
        });
      }
      calls.push(`${lockOptions?.readOnly ? "EXAMINE" : "SELECT"} ${path}`);
      selected = path;
      return { path, release: () => {} };
    },
    async list() {
      calls.push("LIST");
      return Object.entries(options.folders).map(([path, folder]) => ({
        path,
        flags: new Set(folder.specialUse ? [folder.specialUse] : []),
        specialUse: folder.specialUse,
        specialUseSource: folder.specialUse ? "extension" : undefined,
      })) as unknown as ListResponse[];
    },
    async search(query: { uid?: string; since?: Date }) {
      const folder = folderOf();
      calls.push(`SEARCH ${query.uid ? `UID ${query.uid}` : "SINCE"}`);
      if (failing("search")) return false;
      return query.uid
        ? expand(query.uid, folder.messages.keys())
        : [...folder.messages.keys()];
    },
    async *fetch(
      range: string,
      _query: unknown,
      fetchOptions?: { changedSince?: bigint },
    ) {
      const folder = folderOf();
      calls.push(
        `FETCH ${range}${fetchOptions?.changedSince ? ` CHANGEDSINCE ${fetchOptions.changedSince}` : ""}`,
      );
      for (const uid of expand(range, folder.messages.keys())) {
        const message = folder.messages.get(uid);
        if (!message) continue;
        if (
          fetchOptions?.changedSince &&
          BigInt(message.modseq) <= fetchOptions.changedSince
        ) {
          continue;
        }
        yield {
          seq: uid,
          uid,
          flags: new Set(message.flags),
          size: 10,
          envelope: { subject: `Message ${uid}`, messageId: `<${uid}@fake>` },
          internalDate: new Date("2026-03-20T00:00:00.000Z"),
        } as FetchMessageObject;
      }
    },
    async fetchOne() {
      return false;
    },
    async messageFlagsAdd(range: string, flags: string[]) {
      calls.push(`STORE ${range} +FLAGS ${flags.join(" ")}`);
      if (failing("store")) return false;
      for (const uid of expand(range, folderOf().messages.keys())) {
        const message = folderOf().messages.get(uid);
        if (!message) continue;
        for (const flag of flags) message.flags.add(flag);
        touch(message);
      }
      return true;
    },
    async messageFlagsRemove(range: string, flags: string[]) {
      calls.push(`STORE ${range} -FLAGS ${flags.join(" ")}`);
      if (failing("store")) return false;
      for (const uid of expand(range, folderOf().messages.keys())) {
        const message = folderOf().messages.get(uid);
        if (!message) continue;
        for (const flag of flags) message.flags.delete(flag);
        touch(message);
      }
      return true;
    },
    async messageMove(range: string, destination: string) {
      calls.push(`MOVE ${range} ${destination}`);
      const target = options.folders[destination];
      if (failing("move") || !target) return false;
      const source = folderOf();
      const uidMap = new Map<number, number>();
      for (const uid of expand(range, source.messages.keys())) {
        const message = source.messages.get(uid);
        if (!message) continue;
        source.messages.delete(uid);
        const next = target.uidNext;
        target.uidNext += 1;
        target.messages.set(next, message);
        uidMap.set(uid, next);
      }
      return {
        path: selected ?? "",
        destination,
        ...(options.copyUid === false
          ? {}
          : { uidValidity: BigInt(target.uidValidity), uidMap }),
      };
    },
    async messageDelete(range: string) {
      calls.push(`EXPUNGE ${range}`);
      if (failing("expunge")) return false;
      const folder = folderOf();
      for (const uid of expand(range, folder.messages.keys())) {
        folder.messages.delete(uid);
      }
      return true;
    },
  };

  return { client: client as unknown as MailImapClient, calls };
}
