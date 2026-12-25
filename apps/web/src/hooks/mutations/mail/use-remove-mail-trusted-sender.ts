import { useMutation, useQueryClient } from "@tanstack/react-query";
import i18n from "i18next";
import removeMailTrustedSender from "@/fetchers/mail/remove-mail-trusted-sender";
import { mailQueryKeys } from "@/hooks/queries/mail/mail-query-keys";
import { toast } from "@/lib/toast";

function useRemoveMailTrustedSender() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => removeMailTrustedSender(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: mailQueryKeys.trustedSenders,
      });
      void queryClient.invalidateQueries({ queryKey: mailQueryKeys.messages });
    },
    onError: (error) => {
      toast.error(
        error instanceof Error && error.message
          ? error.message
          : i18n.t("mail:preferences.saveFailed"),
      );
    },
  });
}

export default useRemoveMailTrustedSender;
