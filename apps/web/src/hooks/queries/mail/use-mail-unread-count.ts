import { useQuery } from "@tanstack/react-query";
import getMailUnreadCount from "@/fetchers/mail/get-mail-unread-count";
import { MAIL_REFETCH_INTERVAL_MS, mailQueryKeys } from "./mail-query-keys";

function useMailUnreadCount() {
  return useQuery({
    queryKey: mailQueryKeys.unreadCount,
    queryFn: getMailUnreadCount,
    select: (data) => data.count,
    refetchInterval: MAIL_REFETCH_INTERVAL_MS,
  });
}

export default useMailUnreadCount;
