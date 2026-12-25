import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { SquarePlusIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import getColumns from "@/fetchers/column/get-columns";
import useUpdateQuickNote from "@/hooks/mutations/quick-note/use-update-quick-note";
import useCreateTask from "@/hooks/mutations/task/use-create-task";
import { getInitialTaskColumn } from "@/lib/initial-task-column";
import { toast } from "@/lib/toast";
import type { QuickNote } from "@/types/quick-note";

type ConvertInput = {
  note: QuickNote;
  workspaceId: string;
  projectId: string;
  title: string;
  description: string;
};

/**
 * Creates the task through the regular task mutation, so permissions,
 * activity, events and live updates are the same as for any new task, and
 * then completes the note with a link to it.
 */
export function useConvertQuickNote() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { mutateAsync: createTask } = useCreateTask();
  const { mutateAsync: updateNote } = useUpdateQuickNote();
  const [isPending, setIsPending] = useState(false);

  const convert = async ({
    note,
    workspaceId,
    projectId,
    title,
    description,
  }: ConvertInput) => {
    setIsPending(true);
    try {
      const columns = await queryClient.fetchQuery({
        queryKey: ["columns", projectId],
        queryFn: () => getColumns(projectId),
      });
      const task = await createTask({
        title,
        description,
        projectId,
        status: getInitialTaskColumn(columns)?.slug ?? "planned",
        priority: "no-priority",
      });
      toast.success(t("quickNotes:toast.converted"), {
        icon: SquarePlusIcon,
        action: {
          label: t("quickNotes:toast.openTask"),
          onClick: () =>
            void navigate({
              to: "/dashboard/workspace/$workspaceId/project/$projectId/task/$taskId",
              params: { workspaceId, projectId, taskId: task.id },
            }),
        },
      });
      // The task exists now; a failed link only leaves the note open, and the
      // update hook reports that itself.
      await updateNote({
        id: note.id,
        changes: { isDone: true, convertedTaskId: task.id },
      }).catch(() => undefined);
      return true;
    } catch (error) {
      toast.error(
        error instanceof Error && error.message
          ? error.message
          : t("quickNotes:toast.convertFailed"),
      );
      return false;
    } finally {
      setIsPending(false);
    }
  };

  return { convert, isPending };
}
