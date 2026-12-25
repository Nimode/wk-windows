import { useMutation, useQueryClient } from "@tanstack/react-query";
import i18n from "i18next";
import syncMail from "@/fetchers/mail/sync-mail";
import { mailQueryKeys } from "@/hooks/queries/mail/mail-query-keys";
import { toast } from "@/lib/toast";

/** Syncs one account now and reports how that account's sync went. */
function useSyncMail() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (accountId: string) => syncMail(accountId),
    onSuccess: ({ accounts }, accountId) => {
      queryClient.setQueryData(mailQueryKeys.accounts, accounts);
      void queryClient.invalidateQueries({ queryKey: mailQueryKeys.messages });
      const synced = accounts.find((account) => account.id === accountId);
      if (synced?.lastSyncStatus === "error") {
        toast.error(i18n.t("mail:page.syncFailed"));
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
