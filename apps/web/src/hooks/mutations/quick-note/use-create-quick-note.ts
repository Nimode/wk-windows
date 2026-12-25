import { useMutation, useQueryClient } from "@tanstack/react-query";
import i18n from "i18next";
import createQuickNote from "@/fetchers/quick-note/create-quick-note";
import {
  prependQuickNote,
  removeQuickNote,
} from "@/hooks/queries/quick-note/quick-note-pages";
import { toast } from "@/lib/toast";
import type { CreateQuickNoteRequest } from "@/types/quick-note";
import {
  pendingQuickNoteId,
  refreshQuickNotes,
  rollbackQuickNotes,
  snapshotQuickNotes,
  updateQuickNoteList,
} from "./optimistic-quick-notes";

/** The note shows at the top of the open list before the server answers. */
function useCreateQuickNote() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (request: CreateQuickNoteRequest) => createQuickNote(request),
    onMutate: async (request) => {
      const snapshot = await snapshotQuickNotes(queryClient);
      const pendingId = pendingQuickNoteId();
      const now = new Date().toISOString();
      updateQuickNoteList(queryClient, "open", (data) =>
        prependQuickNote(data, {
          id: pendingId,
          content: request.content.trim(),
          isDone: false,
          doneAt: null,
          convertedTaskId: null,
          convertedTask: null,
          sourceMail: null,
          createdAt: now,
          updatedAt: now,
        }),
      );
      return { snapshot, pendingId };
    },
    onSuccess: (note, _request, context) => {
      updateQuickNoteList(queryClient, "open", (data) =>
        prependQuickNote(removeQuickNote(data, context.pendingId), note),
      );
    },
    onError: (_error, _request, context) => {
      rollbackQuickNotes(queryClient, context?.snapshot);
      toast.error(i18n.t("quickNotes:toast.saveFailed"));
    },
    onSettled: () => refreshQuickNotes(queryClient),
  });
}

export default useCreateQuickNote;
