import { useMutation, useQueryClient } from "@tanstack/react-query";
import i18n from "i18next";
import updateQuickNote from "@/fetchers/quick-note/update-quick-note";
import {
  patchQuickNote,
  removeQuickNote,
} from "@/hooks/queries/quick-note/quick-note-pages";
import { toast } from "@/lib/toast";
import type { UpdateQuickNoteRequest } from "@/types/quick-note";
import {
  refreshQuickNotes,
  rollbackQuickNotes,
  snapshotQuickNotes,
  updateQuickNoteList,
} from "./optimistic-quick-notes";

type UpdateVariables = { id: string; changes: UpdateQuickNoteRequest };

/**
 * Edits show at once. Completing or restoring takes the note out of the list
 * it was in; the other list picks it up on the refetch that follows.
 */
function useUpdateQuickNote() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, changes }: UpdateVariables) =>
      updateQuickNote(id, changes),
    onMutate: async ({ id, changes }) => {
      const snapshot = await snapshotQuickNotes(queryClient);
      const { convertedTaskId: _linked, ...visible } = changes;
      for (const status of ["open", "done"] as const) {
        updateQuickNoteList(queryClient, status, (data) => {
          const leaves =
            changes.isDone !== undefined &&
            changes.isDone !== (status === "done");
          return leaves
            ? removeQuickNote(data, id)
            : patchQuickNote(data, id, visible);
        });
      }
      return { snapshot };
    },
    onError: (_error, _variables, context) => {
      rollbackQuickNotes(queryClient, context?.snapshot);
      toast.error(i18n.t("quickNotes:toast.updateFailed"));
    },
    onSettled: () => refreshQuickNotes(queryClient),
  });
}

export default useUpdateQuickNote;
