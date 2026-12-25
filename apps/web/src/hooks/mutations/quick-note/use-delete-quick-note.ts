import { useMutation, useQueryClient } from "@tanstack/react-query";
import i18n from "i18next";
import deleteQuickNote from "@/fetchers/quick-note/delete-quick-note";
import { removeQuickNote } from "@/hooks/queries/quick-note/quick-note-pages";
import { toast } from "@/lib/toast";
import {
  refreshQuickNotes,
  rollbackQuickNotes,
  snapshotQuickNotes,
  updateQuickNoteList,
} from "./optimistic-quick-notes";

function useDeleteQuickNote() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deleteQuickNote(id),
    onMutate: async (id) => {
      const snapshot = await snapshotQuickNotes(queryClient);
      for (const status of ["open", "done"] as const) {
        updateQuickNoteList(queryClient, status, (data) =>
          removeQuickNote(data, id),
        );
      }
      return { snapshot };
    },
    onError: (_error, _id, context) => {
      rollbackQuickNotes(queryClient, context?.snapshot);
      toast.error(i18n.t("quickNotes:toast.deleteFailed"));
    },
    onSettled: () => refreshQuickNotes(queryClient),
  });
}

export default useDeleteQuickNote;
