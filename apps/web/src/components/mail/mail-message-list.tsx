import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import type { MailMessageSummary } from "@/types/mail";
import { MailListItem } from "./mail-list-item";

type MailMessageListProps = {
  messages: MailMessageSummary[];
  accountLabels: ReadonlyMap<string, string>;
  showAccount: boolean;
  filtered: boolean;
  selectedId?: string;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  onSelect: (message: MailMessageSummary) => void;
};

export function MailMessageList({
  messages,
  accountLabels,
  showAccount,
  filtered,
  selectedId,
  hasMore,
  loadingMore,
  onLoadMore,
  onSelect,
}: MailMessageListProps) {
  const { t } = useTranslation();

  if (messages.length === 0) {
    return (
      <p className="p-5 text-muted-foreground text-sm">
        {filtered ? t("mail:page.noResults") : t("mail:page.emptyInbox")}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2 p-2">
      <ul aria-label={t("mail:list.label")} className="flex flex-col gap-0.5">
        {messages.map((message) => (
          <MailListItem
            key={message.id}
            message={message}
            accountLabel={
              showAccount ? accountLabels.get(message.accountId) : undefined
            }
            isSelected={message.id === selectedId}
            onSelect={onSelect}
          />
        ))}
      </ul>
      {hasMore ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="self-center text-muted-foreground"
          disabled={loadingMore}
          onClick={onLoadMore}
        >
          {loadingMore ? t("mail:page.loadingMore") : t("mail:page.loadMore")}
        </Button>
      ) : null}
    </div>
  );
}
