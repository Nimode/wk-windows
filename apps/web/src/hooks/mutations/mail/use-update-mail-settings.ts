import { useMutation, useQueryClient } from "@tanstack/react-query";
import i18n from "i18next";
import updateMailSettings from "@/fetchers/mail/update-mail-settings";
import { mailQueryKeys } from "@/hooks/queries/mail/mail-query-keys";
import { toast } from "@/lib/toast";
import type { MailSettings } from "@/types/mail";

function useUpdateMailSettings() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (patch: Partial<MailSettings>) => updateMailSettings(patch),
    onMutate: async (patch) => {
      await queryClient.cancelQueries({ queryKey: mailQueryKeys.settings });
      const previous = queryClient.getQueryData<MailSettings>(
        mailQueryKeys.settings,
      );
      if (previous) {
        queryClient.setQueryData(mailQueryKeys.settings, {
          ...previous,
          ...patch,
        });
      }
      return { previous };
    },
    onSuccess: (settings) => {
      queryClient.setQueryData(mailQueryKeys.settings, settings);
      // Whether remote images load is part of each message.
      void queryClient.invalidateQueries({ queryKey: mailQueryKeys.messages });
    },
    onError: (error, _patch, context) => {
      if (context?.previous) {
        queryClient.setQueryData(mailQueryKeys.settings, context.previous);
      }
      toast.error(
        error instanceof Error && error.message
          ? error.message
          : i18n.t("mail:preferences.saveFailed"),
      );
    },
  });
}

export default useUpdateMailSettings;
