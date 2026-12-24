import { useMutation, useQueryClient } from "@tanstack/react-query";
import i18n from "i18next";
import updateMailAccount from "@/fetchers/mail/update-mail-account";
import { mailQueryKeys } from "@/hooks/queries/mail/mail-query-keys";
import { toast } from "@/lib/toast";
import type { UpdateMailAccountRequest } from "@/types/mail";

type UpdateMailAccountInput = {
  id: string;
  json: UpdateMailAccountRequest;
  successMessage?: string;
};

function useUpdateMailAccount() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, json }: UpdateMailAccountInput) =>
      updateMailAccount(id, json),
    onSuccess: (_account, { successMessage }) => {
      void queryClient.invalidateQueries({ queryKey: mailQueryKeys.accounts });
      toast.success(successMessage ?? i18n.t("mail:accounts.toastUpdated"));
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

export default useUpdateMailAccount;
