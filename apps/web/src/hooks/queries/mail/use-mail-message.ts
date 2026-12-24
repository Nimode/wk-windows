import { useQuery } from "@tanstack/react-query";
import getMailMessage from "@/fetchers/mail/get-mail-message";
import { mailQueryKeys } from "./mail-query-keys";

function useMailMessage(id: string | undefined) {
  return useQuery({
    queryKey: mailQueryKeys.message(id ?? ""),
    queryFn: () => getMailMessage(id as string),
    enabled: Boolean(id),
    // Stored mail does not change; only its read state does, locally.
    staleTime: Number.POSITIVE_INFINITY,
  });
}

export default useMailMessage;
