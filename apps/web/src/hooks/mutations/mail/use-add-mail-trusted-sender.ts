import { useMutation, useQueryClient } from "@tanstack/react-query";
import i18n from "i18next";
import addMailTrustedSender from "@/fetchers/mail/add-mail-trusted-sender";
import { mailQueryKeys } from "@/hooks/queries/mail/mail-query-keys";
import { toast } from "@/lib/toast";

function useAddMailTrustedSender() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (address: string) => addMailTrustedSender(address),
    onSuccess: (sender) => {
      void queryClient.invalidateQueries({
        queryKey: mailQueryKeys.trustedSenders,
      });
      void queryClient.invalidateQueries({ queryKey: mailQueryKeys.messages });
      toast.success(
        i18n.t("mail:preferences.senderTrusted", { address: sender.address }),
      );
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

export default useAddMailTrustedSender;
