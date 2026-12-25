import type { FetchMessageObject } from "imapflow";
import { hasFlag } from "../imap/has-flag";
import type { MailImapClient } from "../imap/mail-imap-client";
import { MAIL_RAW_MAX_BYTES } from "../limits";
import { parseFetchedMessage } from "./parse-message";
import type { SyncPlan } from "./plan-sync";

export async function searchUids(client: MailImapClient, plan: SyncPlan) {
  const found =
    plan.kind === "window"
      ? await client.search({ since: plan.since }, { uid: true })
      : await client.search({ uid: `${plan.afterUid + 1}:*` }, { uid: true });
  return Array.isArray(found) ? found : [];
}

export async function fetchMetadata(client: MailImapClient, uids: number[]) {
  const metas: FetchMessageObject[] = [];
  if (uids.length === 0) return metas;

  // Commands cannot run while a FETCH is streaming, so collect first.
  for await (const message of client.fetch(
    uids.join(","),
    {
      uid: true,
      size: true,
      flags: true,
      envelope: true,
      bodyStructure: true,
      internalDate: true,
    },
    { uid: true },
  )) {
    metas.push(message);
  }
  return metas.sort((a, b) => a.uid - b.uid);
}

export async function downloadSource(
  client: MailImapClient,
  meta: FetchMessageObject,
) {
  if ((meta.size ?? 0) > MAIL_RAW_MAX_BYTES) return null;
  const message = await client.fetchOne(
    String(meta.uid),
    { source: true },
    { uid: true },
  );
  return message ? (message.source ?? null) : null;
}

export async function parseOrEnvelope(
  meta: FetchMessageObject,
  source: Buffer | null,
) {
  try {
    return await parseFetchedMessage(meta, source);
  } catch {
    // A malformed source still gets listed from its envelope.
    return parseFetchedMessage(meta, null);
  }
}

/** The server's read and star state of a fetched message. */
export function flagsOf(meta: FetchMessageObject) {
  return {
    isRead: hasFlag(meta.flags, "\\Seen"),
    isFlagged: hasFlag(meta.flags, "\\Flagged"),
  };
}
