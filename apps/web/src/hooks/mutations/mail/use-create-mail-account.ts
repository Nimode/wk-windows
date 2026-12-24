import { useMutation, useQueryClient } from "@tanstack/react-query";
import i18n from "i18next";
import createMailAccount from "@/fetchers/mail/create-mail-account";
import syncMail from "@/fetchers/mail/sync-mail";
import { mailQueryKeys } from "@/hooks/queries/mail/mail-query-keys";
import { toast } from "@/lib/toast";
import type { CreateMailAccountRequest } from "@/types/mail";

function useCreateMailAccount() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (json: CreateMailAccountRequest) => createMailAccount(json),
    onSuccess: (account) => {
      void queryClient.invalidateQueries({ queryKey: mailQueryKeys.accounts });
      toast.success(i18n.t("mail:accounts.toastCreated"));
      // Start the first sync right away instead of waiting for the scheduler.
      if (account.enabled) {
        void syncMail(account.id)
          .catch(() => undefined)
          .finally(() =>
            queryClient.invalidateQueries({ queryKey: mailQueryKeys.all }),
          );
      }
    },
    onError: (error) => {
      toast.error(
        error instanceof Error
          ? error.message
          : i18n.t("mail:accounts.toastSaveFailed"),
      );
    },
  });
}

export default useCreateMailAccount;
