import { Mail } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import WorkspaceLayout from "@/components/common/workspace-layout";
import PageTitle from "@/components/page-title";
import useApplyMailAction from "@/hooks/mutations/mail/use-apply-mail-action";
import useMailAccounts from "@/hooks/queries/mail/use-mail-accounts";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { cn } from "@/lib/cn";
import type {
  MailMessageFilters,
  MailMessageSummary,
  MailView,
} from "@/types/mail";
import { MailDetail } from "./mail-detail";
import { MailListPane } from "./mail-list-pane";
import { MailNoAccounts } from "./mail-no-accounts";
import { MailSyncButton } from "./mail-sync-button";

export function MailPage() {
  const { t } = useTranslation();
  const accountsQuery = useMailAccounts({ poll: true });
  const accounts = useMemo(
    () => accountsQuery.data ?? [],
    [accountsQuery.data],
  );
  const [view, setView] = useState<MailView>("inbox");
  const [accountId, setAccountId] = useState<string>();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [search, setSearch] = useState("");
  const q = useDebouncedValue(search.trim(), 300);
  // Ignore a filter for an account that has since been deleted.
  const activeAccountId = accounts.some((account) => account.id === accountId)
    ? accountId
    : undefined;
  const filters = useMemo<MailMessageFilters>(
    () => ({ view, accountId: activeAccountId, unreadOnly, q }),
    [view, activeAccountId, unreadOnly, q],
  );
  const { mutate: applyAction } = useApplyMailAction();
  const [selectedId, setSelectedId] = useState<string>();
  const [wentBack, setWentBack] = useState(false);

  const handleOpen = (message: MailMessageSummary) => {
    setSelectedId(message.id);
    if (!message.isRead) {
      // Whether the server hears about it is the user's sync-on-open choice.
      applyAction({
        action: "markRead",
        ids: [message.id],
        opened: true,
        silent: true,
      });
    }
  };

  const handleRemoved = (ids: readonly string[]) => {
    if (selectedId && ids.includes(selectedId)) setSelectedId(undefined);
  };

  const handleViewChange = (next: MailView) => {
    setView(next);
    setSelectedId(undefined);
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
          // Flex sizing (not percentage heights) bounds both panes to the page,
          // and overflow-hidden keeps a tall mail from scrolling the whole page.
          <div className="flex h-full min-h-0 overflow-hidden">
            {/* One pane at a time below lg: the list, or the opened message. */}
            <div
              className={cn(
                "flex min-h-0 w-full shrink-0 flex-col overflow-hidden border-border/60 lg:flex lg:w-[26rem] lg:border-r",
                selectedId && "hidden",
                wentBack &&
                  "max-lg:transition-[translate,opacity] max-lg:duration-200 max-lg:ease-out max-lg:starting:-translate-x-6 max-lg:starting:opacity-0 motion-reduce:max-lg:starting:translate-x-0",
              )}
            >
              <MailListPane
                accounts={accounts}
                accountsPending={accountsQuery.isPending}
                filters={filters}
                search={search}
                selectedId={selectedId}
                onViewChange={handleViewChange}
                onAccountChange={setAccountId}
                onUnreadOnlyChange={setUnreadOnly}
                onSearchChange={setSearch}
                onOpen={handleOpen}
                onRemoved={handleRemoved}
              />
            </div>
            <div
              className={cn(
                "flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden max-lg:transition-[translate,opacity] max-lg:duration-200 max-lg:ease-out max-lg:starting:translate-x-6 max-lg:starting:opacity-0 motion-reduce:max-lg:starting:translate-x-0",
                !selectedId && "hidden lg:flex",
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
                  onRemoved={() => setSelectedId(undefined)}
                />
              ) : (
                <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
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
