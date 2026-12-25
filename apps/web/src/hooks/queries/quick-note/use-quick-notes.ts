import { useInfiniteQuery } from "@tanstack/react-query";
import listQuickNotes from "@/fetchers/quick-note/list-quick-notes";
import type { QuickNoteStatus } from "@/types/quick-note";
import { quickNoteQueryKeys } from "./quick-note-query-keys";

function useQuickNotes(status: QuickNoteStatus) {
  return useInfiniteQuery({
    queryKey: quickNoteQueryKeys.list(status),
    queryFn: ({ pageParam }) => listQuickNotes(status, pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => lastPage.nextOffset ?? undefined,
  });
}

export default useQuickNotes;
