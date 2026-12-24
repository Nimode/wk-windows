import { useMutation } from "@tanstack/react-query";
import testMailConnection from "@/fetchers/mail/test-mail-connection";
import type { TestMailConnectionRequest } from "@/types/mail";

function useTestMailConnection() {
  return useMutation({
    mutationFn: (json: TestMailConnectionRequest) => testMailConnection(json),
  });
}

export default useTestMailConnection;
