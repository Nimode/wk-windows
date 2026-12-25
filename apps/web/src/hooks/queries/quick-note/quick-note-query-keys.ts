import type { QuickNoteStatus } from "@/types/quick-note";

export const quickNoteQueryKeys = {
  all: ["quick-notes"] as const,
  lists: ["quick-notes", "list"] as const,
  list: (status: QuickNoteStatus) => ["quick-notes", "list", status] as const,
};
