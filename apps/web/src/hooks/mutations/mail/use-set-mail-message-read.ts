import { useMutation, useQueryClient } from "@tanstack/react-query";
import setMailMessageRead from "@/fetchers/mail/set-mail-message-read";
import { mailQueryKeys } from "@/hooks/queries/mail/mail-query-keys";
import type { MailMessage } from "@/types/mail";

function useSetMailMessageRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, isRead }: { id: string; isRead: boolean }) =>
      setMailMessageRead(id, isRead),
    onSuccess: (message) => {
      queryClient.setQueryData<MailMessage>(
        mailQueryKeys.message(message.id),
        (current) =>
          current ? { ...current, isRead: message.isRead } : current,
      );
      void queryClient.invalidateQueries({ queryKey: mailQueryKeys.messages });
      void queryClient.invalidateQueries({
        queryKey: mailQueryKeys.unreadCount,
      });
    },
  });
}

export default useSetMailMessageRead;
