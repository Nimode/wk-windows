import type { MessageEnvelopeObject, MessageStructureObject } from "imapflow";
import { simpleParser } from "mailparser";
import type { MailAddress } from "../../database/schema";
import { MAIL_BODY_MAX_BYTES } from "../limits";
import { buildSnippet } from "./build-snippet";
import { type AttachmentPart, collectAttachments } from "./collect-attachments";
import { prepareBodies } from "./prepare-bodies";
import { toMailAddresses } from "./to-mail-addresses";

export type FetchedMessageMeta = {
  uid: number;
  size?: number;
  envelope?: MessageEnvelopeObject;
  bodyStructure?: MessageStructureObject;
  internalDate?: Date | string;
};

export type ParsedMailRecord = {
  uid: number;
  messageId: string | null;
  subject: string | null;
  fromName: string | null;
  fromAddress: string | null;
  toAddresses: MailAddress[];
  ccAddresses: MailAddress[];
  sentAt: Date;
  snippet: string;
  html: string | null;
  htmlTruncated: boolean;
  text: string | null;
  textTruncated: boolean;
  oversized: boolean;
  attachments: AttachmentPart[];
};

function validDate(value: Date | string | undefined): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function short(value: string | undefined, max: number): string | null {
  const trimmed = value?.trim();
  return trimmed ? Array.from(trimmed).slice(0, max).join("") : null;
}

function envelopeAddresses(list: MessageEnvelopeObject["from"]): MailAddress[] {
  return (list ?? [])
    .map((entry) => ({
      name: entry.name?.trim() || null,
      address: entry.address?.trim() || null,
    }))
    .filter((entry) => entry.name || entry.address);
}

/** Envelope-only record for messages too large to download. */
function fromEnvelope(meta: FetchedMessageMeta, now: Date): ParsedMailRecord {
  const envelope = meta.envelope ?? {};
  const from = envelopeAddresses(envelope.from)[0];

  return {
    uid: meta.uid,
    messageId: short(envelope.messageId, 998),
    subject: short(envelope.subject, 998),
    fromName: from?.name ?? null,
    fromAddress: from?.address ?? null,
    toAddresses: envelopeAddresses(envelope.to),
    ccAddresses: envelopeAddresses(envelope.cc),
    sentAt: validDate(envelope.date) ?? validDate(meta.internalDate) ?? now,
    snippet: "",
    html: null,
    htmlTruncated: false,
    text: null,
    textTruncated: false,
    oversized: true,
    attachments: collectAttachments(meta.bodyStructure),
  };
}

/**
 * Builds the stored record for one message. `source` is null when the
 * message was over the download limit.
 */
export async function parseFetchedMessage(
  meta: FetchedMessageMeta,
  source: Buffer | null,
  now = new Date(),
): Promise<ParsedMailRecord> {
  if (!source) return fromEnvelope(meta, now);

  const parsed = await simpleParser(source, {
    skipImageLinks: true,
    skipTextLinks: true,
    skipTextToHtml: true,
    maxHtmlLengthToParse: MAIL_BODY_MAX_BYTES,
  });
  const from = toMailAddresses(parsed.from)[0];
  const bodies = prepareBodies(parsed.html, parsed.text);

  return {
    uid: meta.uid,
    messageId: short(parsed.messageId ?? meta.envelope?.messageId, 998),
    subject: short(parsed.subject ?? meta.envelope?.subject, 998),
    fromName: from?.name ?? null,
    fromAddress: from?.address ?? null,
    toAddresses: toMailAddresses(parsed.to),
    ccAddresses: toMailAddresses(parsed.cc),
    sentAt:
      validDate(parsed.date) ??
      validDate(meta.envelope?.date) ??
      validDate(meta.internalDate) ??
      now,
    snippet: buildSnippet(parsed.text),
    ...bodies,
    oversized: false,
    attachments: collectAttachments(meta.bodyStructure),
  };
}
