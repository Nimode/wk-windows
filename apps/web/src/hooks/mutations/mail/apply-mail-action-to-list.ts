import type { InfiniteData } from "@tanstack/react-query";
import type {
  MailFolder,
  MailMessageAction,
  MailMessagePage,
  MailView,
} from "@/types/mail";

type ActionTarget = { folder: MailFolder; isRead: boolean; isFlagged: boolean };

/** The message as it will be after the action; null once it is gone. */
export function applyActionToMessage<T extends ActionTarget>(
  message: T,
  action: MailMessageAction,
): T | null {
  switch (action) {
    case "markRead":
      return { ...message, isRead: true };
    case "markUnread":
      return { ...message, isRead: false };
    case "star":
      return { ...message, isFlagged: true };
    case "unstar":
      return { ...message, isFlagged: false };
    case "delete":
      return message.folder === "inbox"
        ? { ...message, folder: "trash" }
        : message;
    case "restore":
      return message.folder === "trash"
        ? { ...message, folder: "inbox" }
        : message;
    case "deleteForever":
      return message.folder === "trash" ? null : message;
  }
}

export function belongsToView(message: ActionTarget, view: MailView): boolean {
  if (view === "trash") return message.folder === "trash";
  if (view === "starred")
    return message.folder === "inbox" && message.isFlagged;
  return message.folder === "inbox";
}

/**
 * Applies an action to one cached list. Messages that leave the view
 * disappear; read-state changes stay in place even under "unread only", so
 * rows do not jump away while the user works through them.
 */
export function applyActionToPages(
  data: InfiniteData<MailMessagePage>,
  ids: ReadonlySet<string>,
  action: MailMessageAction,
  view: MailView,
): InfiniteData<MailMessagePage> {
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      items: page.items.flatMap((item) => {
        if (!ids.has(item.id)) return [item];
        const next = applyActionToMessage(item, action);
        return next && belongsToView(next, view) ? [next] : [];
      }),
    })),
  };
}
