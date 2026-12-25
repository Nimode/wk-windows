import { createWriteStream } from "node:fs";
import fs from "node:fs/promises";
import { pipeline } from "node:stream/promises";
import { and, eq } from "drizzle-orm";
import type { ImapFlow } from "imapflow";
import db from "../../database";
import { mailAttachmentTable, mailMessageTable } from "../../database/schema";
import { ApiError } from "../../errors/api-error";
import { markFromInternet } from "../../standalone/mark-from-internet";
import {
  openWithSystemDefault,
  revealInFolder,
} from "../../standalone/open-with-system-default";
import { isStandaloneDesktopMode } from "../../standalone/paths";
import { prepareOpenedFilePath } from "../../standalone/prepare-opened-file-path";
import { loadFolderStates } from "../folder-state";
import { INBOX_PATH } from "../folders";
import { withImapClient } from "../imap/create-imap-client";
import { describeImapError } from "../imap/describe-imap-error";
import { isExecutableFilename } from "../is-executable-filename";
import { MAIL_ATTACHMENT_MAX_BYTES } from "../limits";
import { resolveLoginUsername } from "../login-credentials";
import { decryptMailPassword } from "../password-crypto";
import { findOwnedAccount } from "./find-owned-account";

type AttachmentLocation = {
  path: string;
  uid: number;
  uidValidity: number;
  partId: string;
};

function messageUnavailable() {
  return new ApiError(409, {
    message: "This message is no longer available on the mail server",
    code: "MAIL_MESSAGE_UNAVAILABLE",
  });
}

function attachmentTooLarge() {
  return new ApiError(413, {
    message: "The attachment is too large to open",
    code: "MAIL_ATTACHMENT_TOO_LARGE",
  });
}

async function downloadPart(
  client: ImapFlow,
  location: AttachmentLocation,
  target: string,
) {
  const lock = await client.getMailboxLock(location.path, { readOnly: true });
  try {
    // UIDs from an older UIDVALIDITY may point at a different message now.
    if (
      Number(client.mailbox && client.mailbox.uidValidity) !==
      location.uidValidity
    ) {
      throw messageUnavailable();
    }
    const download = await client.download(
      String(location.uid),
      location.partId,
      { uid: true, maxBytes: MAIL_ATTACHMENT_MAX_BYTES + 1 },
    );
    if (!download.content) throw messageUnavailable();

    await pipeline(download.content, createWriteStream(target));
    const { size } = await fs.stat(target);
    if (size > MAIL_ATTACHMENT_MAX_BYTES) throw attachmentTooLarge();
  } finally {
    lock.release();
  }
}

/**
 * Downloads one attachment from the mail server on demand and opens it with
 * the default app. Desktop only: on a server it would open on the server.
 */
export async function openMailAttachment(
  userId: string,
  messageId: string,
  attachmentId: string,
) {
  if (!isStandaloneDesktopMode()) {
    throw new ApiError(400, {
      message: "Opening attachments is only available in the desktop app",
      code: "MAIL_OPEN_DESKTOP_ONLY",
    });
  }

  const [row] = await db
    .select({
      id: mailAttachmentTable.id,
      filename: mailAttachmentTable.filename,
      size: mailAttachmentTable.size,
      partId: mailAttachmentTable.partId,
      accountId: mailMessageTable.accountId,
      folder: mailMessageTable.folder,
      uid: mailMessageTable.uid,
      uidValidity: mailMessageTable.uidValidity,
    })
    .from(mailAttachmentTable)
    .innerJoin(
      mailMessageTable,
      eq(mailAttachmentTable.mailMessageId, mailMessageTable.id),
    )
    .where(
      and(
        eq(mailAttachmentTable.id, attachmentId),
        eq(mailMessageTable.id, messageId),
        eq(mailMessageTable.userId, userId),
      ),
    )
    .limit(1);
  if (!row) {
    throw new ApiError(404, {
      message: "Attachment not found",
      code: "MAIL_ATTACHMENT_NOT_FOUND",
    });
  }
  // The server reports encoded (mostly base64) size, about 4/3 of the file.
  if (row.size > Math.ceil((MAIL_ATTACHMENT_MAX_BYTES * 4) / 3) + 4096) {
    throw attachmentTooLarge();
  }

  const account = await findOwnedAccount(userId, row.accountId);
  const path =
    row.folder === "inbox"
      ? INBOX_PATH
      : (await loadFolderStates([account.id])).find(
          (state) => state.role === row.folder,
        )?.path;
  if (!path) throw messageUnavailable();
  const target = await prepareOpenedFilePath(
    `mail-${row.id.slice(0, 12)}`,
    row.filename,
  );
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
      (client) => downloadPart(client, { ...row, path }, target),
    );
  } catch (cause) {
    await fs.rm(target, { force: true });
    if (cause instanceof ApiError) throw cause;
    const error = describeImapError(cause, [password]);
    throw new ApiError(502, {
      message: error.message || "The attachment could not be downloaded",
      code: "MAIL_ATTACHMENT_DOWNLOAD_FAILED",
    });
  }

  await markFromInternet(target);
  const revealed = isExecutableFilename(target);
  await (revealed ? revealInFolder(target) : openWithSystemDefault(target));
  return { ok: true as const, revealed };
}
