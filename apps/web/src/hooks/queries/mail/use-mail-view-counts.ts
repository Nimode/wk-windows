import { useQuery } from "@tanstack/react-query";
import getMailViewCounts from "@/fetchers/mail/get-mail-view-counts";
import { MAIL_REFETCH_INTERVAL_MS, mailQueryKeys } from "./mail-query-keys";

function useMailViewCounts(accountId?: string) {
  return useQuery({
    queryKey: mailQueryKeys.viewCounts(accountId),
    queryFn: () => getMailViewCounts(accountId),
    refetchInterval: MAIL_REFETCH_INTERVAL_MS,
    placeholderData: (previous) => previous,
  });
}

export default useMailViewCounts;
