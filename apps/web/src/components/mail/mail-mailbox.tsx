import { Mail } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import useApplyMailAction from "@/hooks/mutations/mail/use-apply-mail-action";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { cn } from "@/lib/cn";
import type {
  MailAccount,
  MailMessageFilters,
  MailMessageSummary,
  MailView,
} from "@/types/mail";
import { MailDetail } from "./mail-detail";
import { MailListPane } from "./mail-list-pane";

type MailMailboxProps = {
  account: MailAccount;
  /** Open this message first, e.g. when a quick note links to it. */
  initialMessageId?: string;
};

/** The list and the open message of one account. */
export function MailMailbox({ account, initialMessageId }: MailMailboxProps) {
  const { t } = useTranslation();
  const [view, setView] = useState<MailView>("inbox");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [search, setSearch] = useState("");
  const q = useDebouncedValue(search.trim(), 300);
  const filters = useMemo<MailMessageFilters>(
    () => ({ view, accountId: account.id, unreadOnly, q }),
    [view, account.id, unreadOnly, q],
  );
  const { mutate: applyAction } = useApplyMailAction();
  const [selectedId, setSelectedId] = useState<string | undefined>(
    initialMessageId,
  );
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

  return (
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
          account={account}
          filters={filters}
          search={search}
          selectedId={selectedId}
          onViewChange={handleViewChange}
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
  );
}
