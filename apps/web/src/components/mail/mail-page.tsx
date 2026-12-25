import { useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import WorkspaceLayout from "@/components/common/workspace-layout";
import PageTitle from "@/components/page-title";
import useAuth from "@/components/providers/auth-provider/hooks/use-auth";
import { Button } from "@/components/ui/button";
import useMailAccounts from "@/hooks/queries/mail/use-mail-accounts";
import { readLastMailAccount, writeLastMailAccount } from "./last-mail-account";
import { MailMailbox } from "./mail-mailbox";
import { MailNoAccounts } from "./mail-no-accounts";
import { MailSyncButton } from "./mail-sync-button";
import { resolveMailAccountId } from "./resolve-mail-account";

type MailPageProps = {
  /** The account named in the URL, if any. */
  requestedAccountId?: string;
  /** A message of that account to open, from a quick note's mail link. */
  requestedMessageId?: string;
  /** Put this account in the URL in place of a missing or unknown one. */
  onRedirect: (accountId: string) => void;
};

/** One mailbox at a time; the URL says which. */
export function MailPage({
  requestedAccountId,
  requestedMessageId,
  onRedirect,
}: MailPageProps) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const userId = user?.id;
  const accountsQuery = useMailAccounts({ poll: true });
  const accounts = useMemo(
    () => accountsQuery.data ?? [],
    [accountsQuery.data],
  );
  const accountId = accountsQuery.isSuccess
    ? resolveMailAccountId(
        accounts,
        requestedAccountId,
        readLastMailAccount(userId),
      )
    : undefined;
  const account = accounts.find((item) => item.id === accountId);

  useEffect(() => {
    if (accountId && accountId !== requestedAccountId) onRedirect(accountId);
  }, [accountId, requestedAccountId, onRedirect]);

  // Remembered once the URL shows it, so a redirect never overwrites it.
  useEffect(() => {
    if (accountId && accountId === requestedAccountId) {
      writeLastMailAccount(userId, accountId);
    }
  }, [accountId, requestedAccountId, userId]);

  const title = account
    ? t("mail:page.accountTitle", { label: account.label })
    : t("mail:page.title");

  return (
    <>
      <PageTitle title={title} />
      <WorkspaceLayout
        title={title}
        headerActions={account ? <MailSyncButton account={account} /> : null}
      >
        {account ? (
          // Keyed: another mailbox, or a linked message, starts with fresh
          // filters and selection.
          <MailMailbox
            key={`${account.id}:${requestedMessageId ?? ""}`}
            account={account}
            initialMessageId={
              account.id === requestedAccountId ? requestedMessageId : undefined
            }
          />
        ) : accountsQuery.isSuccess ? (
          <MailNoAccounts />
        ) : accountsQuery.isError ? (
          <div className="flex flex-col items-start gap-3 p-5">
            <p role="alert" className="text-muted-foreground text-sm">
              {t("mail:page.loadError")}
            </p>
            <Button
              variant="outline"
              onClick={() => void accountsQuery.refetch()}
            >
              {t("common:error.tryAgain")}
            </Button>
          </div>
        ) : (
          <p role="status" className="p-5 text-muted-foreground text-sm">
            {t("common:empty.loading")}
          </p>
        )}
      </WorkspaceLayout>
    </>
  );
}
