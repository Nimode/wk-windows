import type { MailMessageFilters } from "@/types/mail";

export const mailQueryKeys = {
  all: ["mail"] as const,
  accounts: ["mail", "accounts"] as const,
  messages: ["mail", "messages"] as const,
  messageLists: ["mail", "messages", "list"] as const,
  messageList: (filters: MailMessageFilters) =>
    ["mail", "messages", "list", filters] as const,
  message: (id: string) => ["mail", "messages", "detail", id] as const,
  viewCounts: (accountId?: string) =>
    ["mail", "messages", "counts", accountId ?? "all"] as const,
  unreadCount: ["mail", "unread-count"] as const,
  settings: ["mail", "settings"] as const,
  trustedSenders: ["mail", "trusted-senders"] as const,
};

/** How often open mail views refetch; new mail arrives by background sync. */
export const MAIL_REFETCH_INTERVAL_MS = 60_000;
