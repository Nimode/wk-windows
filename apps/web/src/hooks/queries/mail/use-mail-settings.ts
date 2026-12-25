import { useQuery } from "@tanstack/react-query";
import getMailSettings from "@/fetchers/mail/get-mail-settings";
import { mailQueryKeys } from "./mail-query-keys";

function useMailSettings() {
  return useQuery({
    queryKey: mailQueryKeys.settings,
    queryFn: getMailSettings,
  });
}

export default useMailSettings;
