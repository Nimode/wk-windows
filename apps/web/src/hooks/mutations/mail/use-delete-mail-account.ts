import { useMutation, useQueryClient } from "@tanstack/react-query";
import i18n from "i18next";
import deleteMailAccount from "@/fetchers/mail/delete-mail-account";
import { mailQueryKeys } from "@/hooks/queries/mail/mail-query-keys";
import { toast } from "@/lib/toast";

function useDeleteMailAccount() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deleteMailAccount(id),
    onSuccess: () => {
      // The account's messages are gone too.
      void queryClient.invalidateQueries({ queryKey: mailQueryKeys.all });
      toast.success(i18n.t("mail:accounts.toastDeleted"));
    },
    onError: (error) => {
      toast.error(
        error instanceof Error
          ? error.message
          : i18n.t("mail:accounts.toastDeleteFailed"),
      );
    },
  });
}

export default useDeleteMailAccount;
