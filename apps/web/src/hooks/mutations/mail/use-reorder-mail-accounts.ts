import { useMutation, useQueryClient } from "@tanstack/react-query";
import i18n from "i18next";
import { useCallback } from "react";
import reorderMailAccounts from "@/fetchers/mail/reorder-mail-accounts";
import { mailQueryKeys } from "@/hooks/queries/mail/mail-query-keys";
import { toast } from "@/lib/toast";
import type { MailAccount } from "@/types/mail";

type ReorderVariables = {
  ordered: MailAccount[];
  previous?: MailAccount[];
};

/**
 * Saves a new account order. The list (and with it the sidebar) shows the
 * new order at once; a refused save puts the old order back.
 */
function useReorderMailAccounts() {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: ({ ordered }: ReorderVariables) =>
      reorderMailAccounts(ordered.map((account) => account.id)),
    onError: (error, { previous }) => {
      if (previous) queryClient.setQueryData(mailQueryKeys.accounts, previous);
      toast.error(
        error instanceof Error && error.message
          ? error.message
          : i18n.t("mail:accounts.toastReorderFailed"),
      );
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: mailQueryKeys.accounts });
    },
  });
  const { mutate } = mutation;

  // The cache is written here, not in an awaited `onMutate`, so a dropped row
  // never flashes back to its old place for a frame.
  const reorder = useCallback(
    (ordered: MailAccount[]) => {
      const previous = queryClient.getQueryData<MailAccount[]>(
        mailQueryKeys.accounts,
      );
      queryClient.setQueryData(mailQueryKeys.accounts, ordered);
      void queryClient.cancelQueries({ queryKey: mailQueryKeys.accounts });
      mutate({ ordered, previous });
    },
    [queryClient, mutate],
  );

  return { reorder, isPending: mutation.isPending };
}

export default useReorderMailAccounts;
