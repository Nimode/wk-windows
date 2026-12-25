import { eq } from "drizzle-orm";
import type { FetchMessageObject, ImapFlow } from "imapflow";
import db from "../../database";
import { mailAccountTable } from "../../database/schema";
import {
  describeImapError,
  type MailErrorDescription,
} from "../imap/describe-imap-error";
import { withImapClient } from "../imap/create-imap-client";
import {
  MAIL_INITIAL_WINDOW_DAYS,
  MAIL_MAX_MESSAGES_PER_RUN,
  MAIL_RAW_MAX_BYTES,
  MAIL_SYNC_RUN_BUDGET_MS,
} from "../limits";
import { resolveLoginUsername } from "../login-credentials";
import { decryptMailPassword } from "../password-crypto";
import { parseFetchedMessage } from "./parse-message";
import {
  nextLastSeenUid,
  planSync,
  selectUidsToFetch,
  type SyncPlan,
} from "./plan-sync";
import { storeMessage } from "./store-message";
import { setSyncBacklog } from "./sync-backlog";
import { runExclusive } from "./sync-guard";

type MailAccountRow = typeof mailAccountTable.$inferSelect;

export type SyncOutcome =
  | { status: "ok"; stored: number; capped: boolean }
  | { status: "error"; stored: number; error: MailErrorDescription }
  | { status: "missing" };

type Progress = {
  uidValidity: number | null;
  lastSeenUid: number | null;
  stored: number;
  complete: boolean;
};

async function searchUids(client: ImapFlow, plan: SyncPlan) {
  const found =
    plan.kind === "window"
      ? await client.search({ since: plan.since }, { uid: true })
      : await client.search({ uid: `${plan.afterUid + 1}:*` }, { uid: true });
  return found || [];
}

async function fetchMetadata(client: ImapFlow, uids: number[]) {
  const metas: FetchMessageObject[] = [];
  if (uids.length === 0) return metas;

  // Commands cannot run while a FETCH is streaming, so collect first.
  for await (const message of client.fetch(
    uids.join(","),
    {
      uid: true,
      size: true,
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

async function downloadSource(client: ImapFlow, meta: FetchMessageObject) {
  if ((meta.size ?? 0) > MAIL_RAW_MAX_BYTES) return null;
  const message = await client.fetchOne(
    String(meta.uid),
    { source: true },
    { uid: true },
  );
  return message ? (message.source ?? null) : null;
}

async function parseOrEnvelope(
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

async function syncInbox(
  client: ImapFlow,
  account: MailAccountRow,
  progress: Progress,
  startedAt: number,
) {
  // EXAMINE: the server keeps every flag, \Seen included, untouched.
  const lock = await client.getMailboxLock("INBOX", { readOnly: true });
  try {
    const mailbox = client.mailbox;
    if (!mailbox) {
      throw Object.assign(new Error("INBOX is not available"), {
        mailboxMissing: true,
      });
    }

    const uidValidity = Number(mailbox.uidValidity);
    const uidNext = mailbox.uidNext || null;
    const plan = planSync(
      { uidValidity: account.uidValidity, lastSeenUid: account.lastSeenUid },
      { uidValidity, uidNext },
      new Date(),
      MAIL_INITIAL_WINDOW_DAYS,
    );
    progress.uidValidity = uidValidity;
    progress.lastSeenUid = plan.kind === "window" ? null : plan.afterUid;

    const { uids, capped } = selectUidsToFetch(
      plan,
      await searchUids(client, plan),
      MAIL_MAX_MESSAGES_PER_RUN,
    );
    const processed: number[] = [];
    let complete = !capped;

    for (const meta of await fetchMetadata(client, uids)) {
      if (Date.now() - startedAt > MAIL_SYNC_RUN_BUDGET_MS) {
        complete = false;
        break;
      }
      const record = await parseOrEnvelope(
        meta,
        await downloadSource(client, meta),
      );
      await storeMessage(account, uidValidity, record);
      processed.push(meta.uid);
      progress.stored += 1;
      progress.lastSeenUid = nextLastSeenUid({
        plan,
        processedUids: processed,
        complete: false,
        uidNext,
      });
    }

    progress.lastSeenUid = nextLastSeenUid({
      plan,
      processedUids: processed,
      complete,
      uidNext,
    });
    progress.complete = complete;
  } finally {
    lock.release();
  }
}

async function saveOutcome(
  accountId: string,
  progress: Progress,
  error: MailErrorDescription | null,
) {
  await db
    .update(mailAccountTable)
    .set({
      uidValidity: progress.uidValidity,
      lastSeenUid: progress.lastSeenUid,
      lastSyncAt: new Date(),
      lastSyncStatus: error ? "error" : "ok",
      lastSyncErrorCode: error?.code ?? null,
      lastSyncError: error?.message || null,
    })
    .where(eq(mailAccountTable.id, accountId));
}

async function runSync(accountId: string): Promise<SyncOutcome> {
  const [account] = await db
    .select()
    .from(mailAccountTable)
    .where(eq(mailAccountTable.id, accountId))
    .limit(1);
  if (!account) return { status: "missing" };

  const progress: Progress = {
    uidValidity: account.uidValidity,
    lastSeenUid: account.lastSeenUid,
    stored: 0,
    complete: true,
  };
  let password = "";

  try {
    password = decryptMailPassword(account.password);
    await withImapClient(
      {
        host: account.host,
        port: account.port,
        secure: account.secure,
        username: resolveLoginUsername(account),
        password,
      },
      (client) => syncInbox(client, account, progress, Date.now()),
    );
    await saveOutcome(account.id, progress, null);
    setSyncBacklog(account.id, !progress.complete);
    return {
      status: "ok",
      stored: progress.stored,
      capped: !progress.complete,
    };
  } catch (cause) {
    const error = describeImapError(cause, [password]);
    console.warn(
      `mail: sync of account ${account.id} failed (${error.code}): ${error.message}`,
    );
    setSyncBacklog(account.id, false);
    // Keep what was stored; the next run resumes after it.
    await saveOutcome(account.id, progress, error).catch(() => {});
    return { status: "error", stored: progress.stored, error };
  }
}

/** Syncs one account's INBOX. Concurrent calls for an account share a run. */
export function syncMailAccount(accountId: string): Promise<SyncOutcome> {
  return runExclusive(accountId, () => runSync(accountId));
}
