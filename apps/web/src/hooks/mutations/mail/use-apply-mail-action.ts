import {
  type InfiniteData,
  type QueryKey,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import i18n from "i18next";
import { MAIL_ACTION_DONE_KEYS } from "@/components/mail/mail-copy-keys";
import applyMailMessageAction from "@/fetchers/mail/apply-mail-message-action";
import { mailQueryKeys } from "@/hooks/queries/mail/mail-query-keys";
import { toast } from "@/lib/toast";
import type {
  MailAccount,
  MailMessage,
  MailMessageAction,
  MailMessageFilters,
  MailMessagePage,
} from "@/types/mail";
import {
  applyActionToMessage,
  applyActionToPages,
} from "./apply-mail-action-to-list";
import { describeMailActionFailures } from "./describe-mail-action-failures";
import { summarizeMailAction } from "./summarize-mail-action";

export type ApplyMailActionInput = {
  action: MailMessageAction;
  ids: string[];
  /** Marking read because the message was opened. */
  opened?: boolean;
  /** No toast when everything worked. */
  silent?: boolean;
};

type Snapshot = Array<[QueryKey, unknown]>;

/**
 * Read, star, delete, restore and delete-forever for one or many messages.
 * Lists and open messages change at once; whatever the server refuses is
 * put back by refetching, and a toast says what happened.
 */
function useApplyMailAction() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ action, ids, opened }: ApplyMailActionInput) =>
      applyMailMessageAction({ action, ids, opened }),
    onMutate: async ({ action, ids }) => {
      await queryClient.cancelQueries({ queryKey: mailQueryKeys.messages });
      const snapshot: Snapshot = [];
      const idSet = new Set(ids);

      for (const [key, data] of queryClient.getQueriesData<
        InfiniteData<MailMessagePage>
      >({ queryKey: mailQueryKeys.messageLists })) {
        if (!data) continue;
        snapshot.push([key, data]);
        const filters = key[3] as MailMessageFilters | undefined;
        queryClient.setQueryData(
          key,
          applyActionToPages(data, idSet, action, filters?.view ?? "inbox"),
        );
      }
      for (const id of ids) {
        const key = mailQueryKeys.message(id);
        const message = queryClient.getQueryData<MailMessage>(key);
        if (!message) continue;
        snapshot.push([key, message]);
        const next = applyActionToMessage(message, action);
        if (next) queryClient.setQueryData(key, next);
      }
      return { snapshot };
    },
    onSuccess: (result, { action, silent }) => {
      const summary = summarizeMailAction(result);
      if (summary.failed === 0) {
        if (!silent && summary.succeeded > 0) {
          toast.success(
            i18n.t(MAIL_ACTION_DONE_KEYS[action], { count: summary.succeeded }),
          );
        }
        return;
      }
      const accounts = queryClient.getQueryData<MailAccount[]>(
        mailQueryKeys.accounts,
      );
      toast.error(
        summary.succeeded > 0
          ? i18n.t("mail:actions.partialFailed", {
              failed: summary.failed,
              total: summary.failed + summary.succeeded,
            })
          : i18n.t("mail:actions.syncFailed"),
        { description: describeMailActionFailures(summary, accounts) },
      );
    },
    onError: (error, _input, context) => {
      for (const [key, data] of context?.snapshot ?? []) {
        queryClient.setQueryData(key, data);
      }
      toast.error(i18n.t("mail:actions.syncFailed"), {
        description: error instanceof Error ? error.message : undefined,
      });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: mailQueryKeys.messages });
      // The accounts carry the sidebar's unread counts.
      void queryClient.invalidateQueries({ queryKey: mailQueryKeys.accounts });
    },
  });
}

export default useApplyMailAction;
