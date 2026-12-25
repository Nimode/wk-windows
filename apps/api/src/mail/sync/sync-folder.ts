import type { FolderState } from "../folder-state";
import type { MailFolderRole } from "../folders";
import type { MailImapClient } from "../imap/mail-imap-client";
import {
  MAIL_INITIAL_WINDOW_DAYS,
  MAIL_MAX_MESSAGES_PER_RUN,
  MAIL_SYNC_RUN_BUDGET_MS,
} from "../limits";
import {
  downloadSource,
  fetchMetadata,
  flagsOf,
  parseOrEnvelope,
  searchUids,
} from "./fetch-new-messages";
import { nextLastSeenUid, planSync, selectUidsToFetch } from "./plan-sync";
import { reconcileFolder } from "./reconcile-folder";
import { storeMessage } from "./store-message";

/** What a run learned about one mailbox; saved even when the run fails. */
export type FolderProgress = {
  uidValidity: number | null;
  lastSeenUid: number | null;
  highestModseq: string | null;
  flagsSyncedAt: Date | null;
  stored: number;
  complete: boolean;
};

type SyncFolderInput = {
  account: { id: string; userId: string };
  role: MailFolderRole;
  path: string;
  state: FolderState | undefined;
  startedAt: number;
};

export function initialFolderProgress(
  state: FolderState | undefined,
): FolderProgress {
  return {
    uidValidity: state?.uidValidity ?? null,
    lastSeenUid: state?.lastSeenUid ?? null,
    highestModseq: state?.highestModseq ?? null,
    flagsSyncedAt: state?.flagsSyncedAt ?? null,
    stored: 0,
    complete: true,
  };
}

const overBudget = (startedAt: number) =>
  Date.now() - startedAt > MAIL_SYNC_RUN_BUDGET_MS;

/**
 * One mailbox, opened read-only (EXAMINE) so fetching never sets \Seen:
 * first new mail by UID, then the flags and presence of known mail.
 */
export async function syncFolder(
  client: MailImapClient,
  input: SyncFolderInput,
  progress: FolderProgress,
): Promise<void> {
  const lock = await client.getMailboxLock(input.path, { readOnly: true });
  try {
    const mailbox = client.mailbox;
    if (!mailbox) {
      throw Object.assign(new Error(`${input.path} is not available`), {
        mailboxMissing: true,
      });
    }

    const uidValidity = Number(mailbox.uidValidity);
    const uidNext = mailbox.uidNext || null;
    const plan = planSync(
      {
        uidValidity: input.state?.uidValidity ?? null,
        lastSeenUid: input.state?.lastSeenUid ?? null,
      },
      { uidValidity, uidNext },
      new Date(),
      MAIL_INITIAL_WINDOW_DAYS,
    );
    const sameMailbox = input.state?.uidValidity === uidValidity;
    progress.uidValidity = uidValidity;
    progress.lastSeenUid = plan.kind === "window" ? null : plan.afterUid;
    if (!sameMailbox) progress.highestModseq = null;

    const { uids, capped } = selectUidsToFetch(
      plan,
      await searchUids(client, plan),
      MAIL_MAX_MESSAGES_PER_RUN,
    );
    const processed: number[] = [];
    let complete = !capped;

    for (const meta of await fetchMetadata(client, uids)) {
      if (overBudget(input.startedAt)) {
        complete = false;
        break;
      }
      const record = await parseOrEnvelope(
        meta,
        await downloadSource(client, meta),
      );
      await storeMessage(
        input.account,
        uidValidity,
        { ...record, ...flagsOf(meta) },
        input.role,
      );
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

    if (overBudget(input.startedAt)) {
      complete = false;
    } else {
      const reconciled = await reconcileFolder(client, {
        accountId: input.account.id,
        folder: input.role,
        uidValidity,
        storedModseq: sameMailbox ? (input.state?.highestModseq ?? null) : null,
      });
      progress.highestModseq = reconciled.highestModseq;
      progress.flagsSyncedAt = new Date();
    }
    progress.complete = complete;
  } finally {
    lock.release();
  }
}
