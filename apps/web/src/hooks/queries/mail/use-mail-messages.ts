import { useInfiniteQuery } from "@tanstack/react-query";
import listMailMessages from "@/fetchers/mail/list-mail-messages";
import type { MailMessageFilters } from "@/types/mail";
import { MAIL_REFETCH_INTERVAL_MS, mailQueryKeys } from "./mail-query-keys";

function useMailMessages(filters: MailMessageFilters) {
  return useInfiniteQuery({
    queryKey: mailQueryKeys.messageList(filters),
    queryFn: ({ pageParam }) => listMailMessages(filters, pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => lastPage.nextOffset ?? undefined,
    refetchInterval: MAIL_REFETCH_INTERVAL_MS,
    placeholderData: (previous) => previous,
  });
}

export default useMailMessages;
