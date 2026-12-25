export const MAIL_INITIAL_WINDOW_DAYS = 30;
export const MAIL_MAX_MESSAGES_PER_RUN = 200;
/** Stop starting new downloads once a run has taken this long. */
export const MAIL_SYNC_RUN_BUDGET_MS = 4 * 60 * 1000;
/** Each of the HTML and text bodies is cut to this many UTF-8 bytes. */
export const MAIL_BODY_MAX_BYTES = 2 * 1024 * 1024;
/** Larger messages keep their envelope but their source is not downloaded. */
export const MAIL_RAW_MAX_BYTES = 25 * 1024 * 1024;
export const MAIL_ATTACHMENT_MAX_BYTES = 50 * 1024 * 1024;
export const MAIL_SNIPPET_LENGTH = 200;
export const MAIL_SYNC_CONCURRENCY = 3;
/** Known messages per folder whose flags and presence a sync run re-checks. */
export const MAIL_RECONCILE_MAX_UIDS = 1000;
/** Messages one batch action may name. */
export const MAIL_ACTION_MAX_IDS = 500;
/** Account ids one reorder may name; far above any real number of mailboxes. */
export const MAIL_REORDER_MAX_IDS = 200;

export const MAIL_IMAP_TIMEOUTS = {
  connectionTimeout: 15_000,
  greetingTimeout: 15_000,
  socketTimeout: 60_000,
} as const;

export const MAIL_SYNC_INTERVALS = [5, 15, 30, 60] as const;
export type MailSyncInterval = (typeof MAIL_SYNC_INTERVALS)[number];
