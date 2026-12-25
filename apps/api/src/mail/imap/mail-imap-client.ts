import type { ImapFlow } from "imapflow";

/**
 * The part of ImapFlow that sync and message actions use. Code takes this
 * instead of ImapFlow so tests can drive it with a fake server.
 */
export type MailImapClient = Pick<
  ImapFlow,
  | "mailbox"
  | "capabilities"
  | "usable"
  | "enabled"
  | "getMailboxLock"
  | "list"
  | "search"
  | "fetch"
  | "fetchOne"
  | "messageFlagsAdd"
  | "messageFlagsRemove"
  | "messageMove"
  | "messageDelete"
>;
