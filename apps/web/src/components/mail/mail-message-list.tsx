import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import type { MailMessageSummary, MailView } from "@/types/mail";
import { MailListItem } from "./mail-list-item";
import type { MailSelectAllState } from "./mail-selection";
import type { MailSelectionGesture } from "./use-mail-selection";

type MailMessageListProps = {
  view: MailView;
  messages: MailMessageSummary[];
  accountLabels: ReadonlyMap<string, string>;
  showAccount: boolean;
  filtered: boolean;
  selectedId?: string;
  hasMore: boolean;
  loadingMore: boolean;
  selectAllState: MailSelectAllState;
  isChecked: (id: string) => boolean;
  onLoadMore: () => void;
  onSelect: (message: MailMessageSummary) => void;
  onCheck: (id: string, gesture: MailSelectionGesture) => void;
  onToggleAll: () => void;
};

const EMPTY_KEYS: Record<MailView, string> = {
  inbox: "mail:page.emptyInbox",
  starred: "mail:page.emptyStarred",
  trash: "mail:page.emptyTrash",
};

export function MailMessageList({
  view,
  messages,
  accountLabels,
  showAccount,
  filtered,
  selectedId,
  hasMore,
  loadingMore,
  selectAllState,
  isChecked,
  onLoadMore,
  onSelect,
  onCheck,
  onToggleAll,
}: MailMessageListProps) {
  const { t } = useTranslation();

  if (messages.length === 0) {
    return (
      <p className="p-5 text-muted-foreground text-sm">
        {filtered ? t("mail:page.noResults") : t(EMPTY_KEYS[view])}
      </p>
    );
  }

  const selectionMode = selectAllState !== "none";

  return (
    <div className="flex flex-col gap-2 p-2">
      <label className="flex w-fit cursor-pointer items-center gap-2 px-2.5 pt-1 text-muted-foreground text-xs">
        <Checkbox
          checked={selectAllState === "all"}
          indeterminate={selectAllState === "some"}
          onCheckedChange={onToggleAll}
        />
        {t("mail:list.selectAll")}
      </label>
      <ul aria-label={t("mail:list.label")} className="flex flex-col gap-0.5">
        {messages.map((message) => (
          <MailListItem
            key={message.id}
            message={message}
            accountLabel={
              showAccount ? accountLabels.get(message.accountId) : undefined
            }
            isSelected={message.id === selectedId}
            isChecked={isChecked(message.id)}
            selectionMode={selectionMode}
            onSelect={onSelect}
            onCheck={onCheck}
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
