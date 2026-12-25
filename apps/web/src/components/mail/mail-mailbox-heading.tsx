import type { MailAccount } from "@/types/mail";

type MailMailboxHeadingProps = { account: MailAccount };

/** Names the mailbox on screen: its label and address. */
export function MailMailboxHeading({ account }: MailMailboxHeadingProps) {
  return (
    <div className="flex min-w-0 items-baseline gap-2 pb-2">
      <h2 className="truncate font-medium text-sm">{account.label}</h2>
      <span
        className="min-w-0 truncate text-muted-foreground text-xs"
        title={account.email}
      >
        {account.email}
      </span>
    </div>
  );
}
