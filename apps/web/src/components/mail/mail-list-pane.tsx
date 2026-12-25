import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import useApplyMailAction from "@/hooks/mutations/mail/use-apply-mail-action";
import useMailMessages from "@/hooks/queries/mail/use-mail-messages";
import useMailViewCounts from "@/hooks/queries/mail/use-mail-view-counts";
import type {
  MailAccount,
  MailMessageAction,
  MailMessageFilters,
  MailMessageSummary,
  MailView,
} from "@/types/mail";
import { MailBatchBar } from "./mail-batch-bar";
import { MailDeleteForeverDialog } from "./mail-delete-forever-dialog";
import { MailEmptyTrashButton } from "./mail-empty-trash-button";
import { MailMessageList } from "./mail-message-list";
import { MailToolbar } from "./mail-toolbar";
import { MailViewTabs } from "./mail-view-tabs";
import { useMailSelection } from "./use-mail-selection";

type MailListPaneProps = {
  accounts: MailAccount[];
  accountsPending: boolean;
  filters: MailMessageFilters;
  search: string;
  selectedId?: string;
  onViewChange: (view: MailView) => void;
  onAccountChange: (accountId?: string) => void;
  onUnreadOnlyChange: (unreadOnly: boolean) => void;
  onSearchChange: (search: string) => void;
  onOpen: (message: MailMessageSummary) => void;
  /** These messages left the current view; close the open one if listed. */
  onRemoved: (ids: readonly string[]) => void;
};

const LEAVES_VIEW: ReadonlySet<MailMessageAction> = new Set([
  "delete",
  "restore",
  "deleteForever",
]);

function isInsideDialog(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    target.closest('[role="dialog"],[role="alertdialog"]') !== null
  );
}

export function MailListPane({
  accounts,
  accountsPending,
  filters,
  search,
  selectedId,
  onViewChange,
  onAccountChange,
  onUnreadOnlyChange,
  onSearchChange,
  onOpen,
  onRemoved,
}: MailListPaneProps) {
  const { t } = useTranslation();
  const messagesQuery = useMailMessages(filters);
  const { data: counts } = useMailViewCounts(filters.accountId);
  const { mutate: applyAction, isPending } = useApplyMailAction();
  const [confirmForever, setConfirmForever] = useState(false);

  const messages = useMemo(
    () => messagesQuery.data?.pages.flatMap((page) => page.items) ?? [],
    [messagesQuery.data],
  );
  const orderedIds = useMemo(
    () => messages.map((message) => message.id),
    [messages],
  );
  const selection = useMailSelection(
    orderedIds,
    [filters.view, filters.accountId ?? "", filters.unreadOnly, filters.q].join(
      "|",
    ),
  );
  const accountLabels = useMemo(
    () => new Map(accounts.map((account) => [account.id, account.label])),
    [accounts],
  );
  const { hasSelection, clear } = selection;

  useEffect(() => {
    if (!hasSelection) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isInsideDialog(event.target)) clear();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [hasSelection, clear]);

  const run = (action: MailMessageAction) => {
    const ids = selection.selectedIds;
    applyAction({ action, ids }, { onSettled: () => selection.clear() });
    if (LEAVES_VIEW.has(action)) onRemoved(ids);
  };

  const handleBatchAction = (action: MailMessageAction) => {
    if (action === "deleteForever") setConfirmForever(true);
    else run(action);
  };

  const activeAccount = accounts.find(
    (account) => account.id === filters.accountId,
  );

  return (
    <>
      <div className="border-border/60 border-b px-3 pt-3">
        <MailViewTabs
          view={filters.view}
          counts={counts}
          onViewChange={onViewChange}
        />
      </div>
      {hasSelection ? (
        <MailBatchBar
          view={filters.view}
          count={selection.selectedIds.length}
          pending={isPending}
          onAction={handleBatchAction}
          onClear={clear}
        />
      ) : (
        <MailToolbar
          accounts={accounts}
          accountId={filters.accountId}
          unreadOnly={filters.unreadOnly}
          search={search}
          onAccountChange={onAccountChange}
          onUnreadOnlyChange={onUnreadOnlyChange}
          onSearchChange={onSearchChange}
          trailing={
            filters.view === "trash" && messages.length > 0 ? (
              <MailEmptyTrashButton
                accountId={filters.accountId}
                accountLabel={activeAccount?.label}
              />
            ) : null
          }
        />
      )}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {messagesQuery.isPending || accountsPending ? (
          <p role="status" className="p-5 text-muted-foreground text-sm">
            {t("common:empty.loading")}
          </p>
        ) : messagesQuery.isError && !messagesQuery.data ? (
          <div className="flex flex-col items-start gap-3 p-5">
            <p role="alert" className="text-muted-foreground text-sm">
              {t("mail:page.loadError")}
            </p>
            <Button
              variant="outline"
              onClick={() => void messagesQuery.refetch()}
            >
              {t("common:error.tryAgain")}
            </Button>
          </div>
        ) : (
          <MailMessageList
            view={filters.view}
            messages={messages}
            accountLabels={accountLabels}
            showAccount={accounts.length > 1 && !filters.accountId}
            filtered={Boolean(
              filters.accountId || filters.unreadOnly || filters.q,
            )}
            selectedId={selectedId}
            hasMore={messagesQuery.hasNextPage}
            loadingMore={messagesQuery.isFetchingNextPage}
            selectAllState={selection.allState}
            isChecked={selection.isSelected}
            onLoadMore={() => void messagesQuery.fetchNextPage()}
            onSelect={onOpen}
            onCheck={selection.select}
            onToggleAll={selection.toggleAll}
          />
        )}
      </div>
      <MailDeleteForeverDialog
        open={confirmForever}
        onOpenChange={setConfirmForever}
        count={selection.selectedIds.length}
        pending={isPending}
        onConfirm={() => {
          setConfirmForever(false);
          run("deleteForever");
        }}
      />
    </>
  );
}
