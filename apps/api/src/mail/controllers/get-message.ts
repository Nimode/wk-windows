import { and, asc, eq } from "drizzle-orm";
import db from "../../database";
import {
  mailAttachmentTable,
  mailMessageTable,
  mailTrustedSenderTable,
} from "../../database/schema";
import { ApiError } from "../../errors/api-error";
import { decideRemoteImages } from "../decide-remote-images";
import { normalizeSenderAddress } from "../normalize-sender-address";
import { getMailSettings } from "./get-mail-settings";
import { mailMessageSummaryColumns } from "./list-messages";
import { stripUnsafeImageReferences } from "../sync/is-safe-mail-image-url";

export function mailMessageNotFound() {
  return new ApiError(404, {
    message: "Mail message not found",
    code: "MAIL_MESSAGE_NOT_FOUND",
  });
}

async function trustedAddressesFor(userId: string, fromAddress: string | null) {
  const sender = normalizeSenderAddress(fromAddress);
  if (!sender) return new Set<string>();
  const [row] = await db
    .select({ address: mailTrustedSenderTable.address })
    .from(mailTrustedSenderTable)
    .where(
      and(
        eq(mailTrustedSenderTable.userId, userId),
        eq(mailTrustedSenderTable.address, sender),
      ),
    )
    .limit(1);
  return new Set(row ? [row.address] : []);
}

export async function getMailMessage(userId: string, messageId: string) {
  const [message] = await db
    .select({
      ...mailMessageSummaryColumns,
      toAddresses: mailMessageTable.toAddresses,
      ccAddresses: mailMessageTable.ccAddresses,
      html: mailMessageTable.html,
      text: mailMessageTable.text,
      htmlTruncated: mailMessageTable.htmlTruncated,
      textTruncated: mailMessageTable.textTruncated,
      oversized: mailMessageTable.oversized,
    })
    .from(mailMessageTable)
    .where(
      and(
        eq(mailMessageTable.id, messageId),
        eq(mailMessageTable.userId, userId),
      ),
    )
    .limit(1);
  if (!message) throw mailMessageNotFound();

  const [attachments, settings, trustedAddresses] = await Promise.all([
    db
      .select({
        id: mailAttachmentTable.id,
        filename: mailAttachmentTable.filename,
        contentType: mailAttachmentTable.contentType,
        size: mailAttachmentTable.size,
      })
      .from(mailAttachmentTable)
      .where(eq(mailAttachmentTable.mailMessageId, message.id))
      .orderBy(asc(mailAttachmentTable.partId), asc(mailAttachmentTable.id)),
    getMailSettings(userId),
    trustedAddressesFor(userId, message.fromAddress),
  ]);

  return {
    ...message,
    // Mail stored before this check existed is cleaned on the way out too.
    html: message.html
      ? stripUnsafeImageReferences(message.html)
      : message.html,
    attachments,
    allowRemoteImages: decideRemoteImages({
      autoLoadRemoteImages: settings.autoLoadRemoteImages,
      trustedAddresses,
      fromAddress: message.fromAddress,
    }),
  };
}
