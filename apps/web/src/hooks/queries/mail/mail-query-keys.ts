import type { MailMessageFilters } from "@/types/mail";

export const mailQueryKeys = {
  all: ["mail"] as const,
  accounts: ["mail", "accounts"] as const,
  messages: ["mail", "messages"] as const,
  messageList: (filters: MailMessageFilters) =>
    ["mail", "messages", "list", filters] as const,
  message: (id: string) => ["mail", "messages", "detail", id] as const,
  unreadCount: ["mail", "unread-count"] as const,
};

/** How often open mail views refetch; new mail arrives by background sync. */
export const MAIL_REFETCH_INTERVAL_MS = 60_000;
