import { MailOpenIcon, SearchIcon } from "lucide-react";
import { type ReactNode, useId } from "react";
import { useTranslation } from "react-i18next";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Toggle } from "@/components/ui/toggle";
import type { MailAccount } from "@/types/mail";

const ALL_ACCOUNTS = "all";

type MailToolbarProps = {
  accounts: MailAccount[];
  accountId?: string;
  unreadOnly: boolean;
  search: string;
  onAccountChange: (accountId?: string) => void;
  onUnreadOnlyChange: (unreadOnly: boolean) => void;
  onSearchChange: (search: string) => void;
  /** Extra control at the end of the filter row. */
  trailing?: ReactNode;
};

export function MailToolbar({
  accounts,
  accountId,
  unreadOnly,
  search,
  onAccountChange,
  onUnreadOnlyChange,
  onSearchChange,
  trailing,
}: MailToolbarProps) {
  const { t } = useTranslation();
  const searchId = useId();
  const selected = accounts.find((account) => account.id === accountId);

  return (
    <div className="flex flex-col gap-2 border-border/60 border-b p-3">
      <div className="relative">
        <label htmlFor={searchId} className="sr-only">
          {t("mail:page.searchLabel")}
        </label>
        <SearchIcon
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-2.5 z-10 size-3.5 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          id={searchId}
          type="search"
          size="sm"
          className="[&_input]:ps-8"
          placeholder={t("mail:page.searchPlaceholder")}
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
        />
      </div>
      <div className="flex items-center gap-2">
        {accounts.length > 1 ? (
          <Select
            value={accountId ?? ALL_ACCOUNTS}
            onValueChange={(value) =>
              onAccountChange(
                !value || value === ALL_ACCOUNTS ? undefined : String(value),
              )
            }
          >
            <SelectTrigger
              size="sm"
              className="min-w-0 flex-1"
              aria-label={t("mail:page.filterAccount")}
            >
              <SelectValue>
                {selected?.label ?? t("mail:page.allAccounts")}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_ACCOUNTS}>
                {t("mail:page.allAccounts")}
              </SelectItem>
              {accounts.map((account) => (
                <SelectItem key={account.id} value={account.id}>
                  {account.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <span className="flex-1" />
        )}
        <Toggle
          variant="outline"
          size="sm"
          pressed={unreadOnly}
          onPressedChange={onUnreadOnlyChange}
          className="text-xs"
        >
          <MailOpenIcon aria-hidden="true" />
          {t("mail:page.unreadOnly")}
        </Toggle>
        {trailing}
      </div>
    </div>
  );
}
