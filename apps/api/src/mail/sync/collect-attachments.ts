import type { MessageStructureObject } from "imapflow";

export type AttachmentPart = {
  partId: string;
  filename: string;
  contentType: string;
  size: number;
};

const BODY_TYPES = new Set(["text/plain", "text/html"]);

function filenameOf(node: MessageStructureObject): string | null {
  const name =
    node.dispositionParameters?.filename ?? node.parameters?.name ?? null;
  return name?.trim() || null;
}

function isAttachment(node: MessageStructureObject): boolean {
  const type = node.type.toLowerCase();
  if (type.startsWith("multipart/")) return false;
  if (node.disposition?.toLowerCase() === "attachment") return true;
  // Inline body text is the message itself, not a file.
  if (BODY_TYPES.has(type)) return false;
  return Boolean(filenameOf(node)) || type === "message/rfc822";
}

/**
 * Lists the downloadable parts of a message from its IMAP BODYSTRUCTURE.
 * Parts inside an attached message/rfc822 belong to that message.
 */
export function collectAttachments(
  root: MessageStructureObject | undefined,
): AttachmentPart[] {
  if (!root) return [];
  const found: AttachmentPart[] = [];

  const visit = (node: MessageStructureObject) => {
    if (isAttachment(node)) {
      found.push({
        // A single-part message has no part number; its body is part 1.
        partId: node.part || "1",
        filename:
          filenameOf(node) ??
          (node.type.toLowerCase() === "message/rfc822"
            ? "message.eml"
            : "attachment"),
        contentType: node.type.toLowerCase(),
        size: Math.max(0, node.size ?? 0),
      });
      return;
    }
    for (const child of node.childNodes ?? []) visit(child);
  };

  visit(root);
  return found;
}
