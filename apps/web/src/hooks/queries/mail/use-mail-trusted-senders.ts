import { useQuery } from "@tanstack/react-query";
import listMailTrustedSenders from "@/fetchers/mail/list-mail-trusted-senders";
import { mailQueryKeys } from "./mail-query-keys";

function useMailTrustedSenders() {
  return useQuery({
    queryKey: mailQueryKeys.trustedSenders,
    queryFn: listMailTrustedSenders,
  });
}

export default useMailTrustedSenders;
