import { Mail } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import WorkspaceLayout from "@/components/common/workspace-layout";
import PageTitle from "@/components/page-title";
import { Button } from "@/components/ui/button";
import useSetMailMessageRead from "@/hooks/mutations/mail/use-set-mail-message-read";
import useMailAccounts from "@/hooks/queries/mail/use-mail-accounts";
import useMailMessages from "@/hooks/queries/mail/use-mail-messages";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { cn } from "@/lib/cn";
import type { MailMessageSummary } from "@/types/mail";
import { MailDetail } from "./mail-detail";
import { MailMessageList } from "./mail-message-list";
import { MailNoAccounts } from "./mail-no-accounts";
import { MailSyncButton } from "./mail-sync-button";
import { MailToolbar } from "./mail-toolbar";

export function MailPage() {
  const { t } = useTranslation();
  const accountsQuery = useMailAccounts({ poll: true });
  const accounts = useMemo(
    () => accountsQuery.data ?? [],
    [accountsQuery.data],
  );
  const [accountId, setAccountId] = useState<string>();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [search, setSearch] = useState("");
  const q = useDebouncedValue(search.trim(), 300);
  // Ignore a filter for an account that has since been deleted.
  const activeAccountId = accounts.some((account) => account.id === accountId)
    ? accountId
    : undefined;
  const filters = useMemo(
    () => ({ accountId: activeAccountId, unreadOnly, q }),
    [activeAccountId, unreadOnly, q],
  );
  const messagesQuery = useMailMessages(filters);
  const { mutate: setRead } = useSetMailMessageRead();
  const [selectedId, setSelectedId] = useState<string>();
  const [wentBack, setWentBack] = useState(false);

  const messages = useMemo(
    () => messagesQuery.data?.pages.flatMap((page) => page.items) ?? [],
    [messagesQuery.data],
  );
  const accountLabels = useMemo(
    () => new Map(accounts.map((account) => [account.id, account.label])),
    [accounts],
  );

  const handleSelect = (message: MailMessageSummary) => {
    setSelectedId(message.id);
    if (!message.isRead) setRead({ id: message.id, isRead: true });
  };

  const noAccounts = accountsQuery.isSuccess && accounts.length === 0;

  return (
    <>
      <PageTitle title={t("mail:page.title")} />
      <WorkspaceLayout
        title={t("mail:page.title")}
        headerActions={
          accounts.length > 0 ? <MailSyncButton accounts={accounts} /> : null
        }
      >
        {noAccounts ? (
          <MailNoAccounts />
        ) : (
          <div className="flex h-full min-h-0">
            {/* One pane at a time below lg: the list, or the opened message. */}
            <div
              className={cn(
                "flex w-full shrink-0 flex-col border-border/60 lg:flex lg:w-[26rem] lg:border-r",
                selectedId && "hidden",
                wentBack &&
                  "max-lg:transition-[translate,opacity] max-lg:duration-200 max-lg:ease-out max-lg:starting:-translate-x-6 max-lg:starting:opacity-0 motion-reduce:max-lg:starting:translate-x-0",
              )}
            >
              <MailToolbar
                accounts={accounts}
                accountId={activeAccountId}
                unreadOnly={unreadOnly}
                search={search}
                onAccountChange={setAccountId}
                onUnreadOnlyChange={setUnreadOnly}
                onSearchChange={setSearch}
              />
              <div className="min-h-0 flex-1 overflow-y-auto">
                {messagesQuery.isPending || accountsQuery.isPending ? (
                  <p
                    role="status"
                    className="p-5 text-muted-foreground text-sm"
                  >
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
                    messages={messages}
                    accountLabels={accountLabels}
                    showAccount={accounts.length > 1 && !activeAccountId}
                    filtered={Boolean(activeAccountId || unreadOnly || q)}
                    selectedId={selectedId}
                    hasMore={messagesQuery.hasNextPage}
                    loadingMore={messagesQuery.isFetchingNextPage}
                    onLoadMore={() => void messagesQuery.fetchNextPage()}
                    onSelect={handleSelect}
                  />
                )}
              </div>
            </div>
            <div
              className={cn(
                "min-w-0 flex-1 max-lg:transition-[translate,opacity] max-lg:duration-200 max-lg:ease-out max-lg:starting:translate-x-6 max-lg:starting:opacity-0 motion-reduce:max-lg:starting:translate-x-0",
                !selectedId && "hidden lg:block",
              )}
            >
              {selectedId ? (
                <MailDetail
                  key={selectedId}
                  messageId={selectedId}
                  onBack={() => {
                    setWentBack(true);
                    setSelectedId(undefined);
                  }}
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
                  <Mail
                    aria-hidden="true"
                    className="size-5 text-muted-foreground/50"
                  />
                  <p className="text-muted-foreground text-sm">
                    {t("mail:page.selectPrompt")}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </WorkspaceLayout>
    </>
  );
}
