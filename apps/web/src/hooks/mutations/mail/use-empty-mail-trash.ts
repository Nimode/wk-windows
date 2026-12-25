import { useMutation, useQueryClient } from "@tanstack/react-query";
import i18n from "i18next";
import emptyMailTrash from "@/fetchers/mail/empty-mail-trash";
import { mailQueryKeys } from "@/hooks/queries/mail/mail-query-keys";
import { toast } from "@/lib/toast";
import type { MailAccount } from "@/types/mail";
import { describeMailActionFailures } from "./describe-mail-action-failures";
import { summarizeMailAction } from "./summarize-mail-action";

function useEmptyMailTrash() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (accountId?: string) => emptyMailTrash(accountId),
    onSuccess: (result) => {
      const summary = summarizeMailAction(result);
      if (summary.failed === 0) {
        toast.success(
          i18n.t("mail:trash.emptied", { count: summary.succeeded }),
        );
      } else {
        toast.error(i18n.t("mail:actions.syncFailed"), {
          description: describeMailActionFailures(
            summary,
            queryClient.getQueryData<MailAccount[]>(mailQueryKeys.accounts),
          ),
        });
      }
    },
    onError: (error) => {
      toast.error(i18n.t("mail:actions.syncFailed"), {
        description: error instanceof Error ? error.message : undefined,
      });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: mailQueryKeys.messages });
    },
  });
}

export default useEmptyMailTrash;
