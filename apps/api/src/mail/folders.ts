import type { MailFolderRole } from "../database/schema";

export type { MailFolderRole };

export const MAIL_FOLDER_ROLES = [
  "inbox",
  "trash",
] as const satisfies readonly MailFolderRole[];

export const INBOX_PATH = "INBOX";

/** List views: starred is flagged INBOX mail, not a folder of its own. */
export const MAIL_VIEWS = ["inbox", "starred", "trash"] as const;
export type MailView = (typeof MAIL_VIEWS)[number];
