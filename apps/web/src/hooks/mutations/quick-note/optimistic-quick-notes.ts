import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { quickNoteQueryKeys } from "@/hooks/queries/quick-note/quick-note-query-keys";
import type { QuickNotePages } from "@/hooks/queries/quick-note/quick-note-pages";
import type { QuickNoteStatus } from "@/types/quick-note";

export type QuickNoteSnapshot = Array<[QueryKey, QuickNotePages | undefined]>;

const PENDING_PREFIX = "pending-";

/** Notes shown before the server confirmed them carry a temporary id. */
export function isPendingQuickNote(id: string) {
  return id.startsWith(PENDING_PREFIX);
}

export function pendingQuickNoteId() {
  return `${PENDING_PREFIX}${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

/** Stops in-flight refetches and remembers every list for a rollback. */
export async function snapshotQuickNotes(
  queryClient: QueryClient,
): Promise<QuickNoteSnapshot> {
  await queryClient.cancelQueries({ queryKey: quickNoteQueryKeys.lists });
  return queryClient.getQueriesData<QuickNotePages>({
    queryKey: quickNoteQueryKeys.lists,
  });
}

export function rollbackQuickNotes(
  queryClient: QueryClient,
  snapshot: QuickNoteSnapshot | undefined,
) {
  for (const [key, data] of snapshot ?? []) {
    queryClient.setQueryData(key, data);
  }
}

export function updateQuickNoteList(
  queryClient: QueryClient,
  status: QuickNoteStatus,
  update: (data: QuickNotePages | undefined) => QuickNotePages | undefined,
) {
  queryClient.setQueryData<QuickNotePages>(
    quickNoteQueryKeys.list(status),
    update,
  );
}

export function refreshQuickNotes(queryClient: QueryClient) {
  return queryClient.invalidateQueries({ queryKey: quickNoteQueryKeys.lists });
}
