import { useMutation, useQueryClient } from "@tanstack/react-query";
import i18n from "i18next";
import clearDoneQuickNotes from "@/fetchers/quick-note/clear-done-quick-notes";
import { clearQuickNotes } from "@/hooks/queries/quick-note/quick-note-pages";
import { toast } from "@/lib/toast";
import {
  refreshQuickNotes,
  rollbackQuickNotes,
  snapshotQuickNotes,
  updateQuickNoteList,
} from "./optimistic-quick-notes";

function useClearDoneQuickNotes() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => clearDoneQuickNotes(),
    onMutate: async () => {
      const snapshot = await snapshotQuickNotes(queryClient);
      updateQuickNoteList(queryClient, "done", clearQuickNotes);
      return { snapshot };
    },
    onError: (_error, _variables, context) => {
      rollbackQuickNotes(queryClient, context?.snapshot);
      toast.error(i18n.t("quickNotes:toast.clearFailed"));
    },
    onSettled: () => refreshQuickNotes(queryClient),
  });
}

export default useClearDoneQuickNotes;
