import { MailOpenIcon, SearchIcon } from "lucide-react";
import { type ReactNode, useId } from "react";
import { useTranslation } from "react-i18next";
import { Input } from "@/components/ui/input";
import { Toggle } from "@/components/ui/toggle";

type MailToolbarProps = {
  unreadOnly: boolean;
  search: string;
  onUnreadOnlyChange: (unreadOnly: boolean) => void;
  onSearchChange: (search: string) => void;
  /** Extra control at the end of the filter row. */
  trailing?: ReactNode;
};

/** Search and filters within the current mailbox. */
export function MailToolbar({
  unreadOnly,
  search,
  onUnreadOnlyChange,
  onSearchChange,
  trailing,
}: MailToolbarProps) {
  const { t } = useTranslation();
  const searchId = useId();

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
        <span className="flex-1" />
        {trailing}
      </div>
    </div>
  );
}
