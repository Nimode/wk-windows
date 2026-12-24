import { useMutation, useQueryClient } from "@tanstack/react-query";
import i18n from "i18next";
import syncMail from "@/fetchers/mail/sync-mail";
import { mailQueryKeys } from "@/hooks/queries/mail/mail-query-keys";
import { toast } from "@/lib/toast";

function useSyncMail() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (accountId?: string) => syncMail(accountId),
    onSuccess: ({ accounts }) => {
      queryClient.setQueryData(mailQueryKeys.accounts, accounts);
      void queryClient.invalidateQueries({ queryKey: mailQueryKeys.messages });
      void queryClient.invalidateQueries({
        queryKey: mailQueryKeys.unreadCount,
      });
      if (accounts.some((account) => account.lastSyncStatus === "error")) {
        toast.error(i18n.t("mail:page.syncProblem"));
      } else {
        toast.success(i18n.t("mail:page.toastSynced"));
      }
    },
    onError: (error) => {
      toast.error(
        error instanceof Error
          ? error.message
          : i18n.t("mail:page.toastSyncFailed"),
      );
    },
  });
}

export default useSyncMail;
