import { useQuery } from "@tanstack/react-query";
import listMailAccounts from "@/fetchers/mail/list-mail-accounts";
import { MAIL_REFETCH_INTERVAL_MS, mailQueryKeys } from "./mail-query-keys";

function useMailAccounts({ poll = false }: { poll?: boolean } = {}) {
  return useQuery({
    queryKey: mailQueryKeys.accounts,
    queryFn: listMailAccounts,
    refetchInterval: poll ? MAIL_REFETCH_INTERVAL_MS : false,
  });
}

export default useMailAccounts;
