import { InboxIcon, StarIcon, Trash2Icon } from "lucide-react";
import type { ComponentType } from "react";
import { useTranslation } from "react-i18next";
import { Tabs, TabsList, TabsTab } from "@/components/ui/tabs";
import type { MailView, MailViewCounts } from "@/types/mail";

type MailViewTabsProps = {
  view: MailView;
  counts?: MailViewCounts;
  onViewChange: (view: MailView) => void;
};

const VIEWS: Array<{
  view: MailView;
  labelKey: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  count: (counts: MailViewCounts) => number;
}> = [
  {
    view: "inbox",
    labelKey: "mail:views.inbox",
    icon: InboxIcon,
    count: (counts) => counts.inboxUnread,
  },
  {
    view: "starred",
    labelKey: "mail:views.starred",
    icon: StarIcon,
    count: (counts) => counts.starred,
  },
  {
    view: "trash",
    labelKey: "mail:views.trash",
    icon: Trash2Icon,
    count: (counts) => counts.trash,
  },
];

export function MailViewTabs({
  view,
  counts,
  onViewChange,
}: MailViewTabsProps) {
  const { t } = useTranslation();

  return (
    <Tabs
      value={view}
      onValueChange={(value) => onViewChange(value as MailView)}
    >
      <TabsList aria-label={t("mail:views.label")} className="w-full">
        {VIEWS.map(({ view: value, labelKey, icon: Icon, count }) => {
          const total = counts ? count(counts) : 0;
          return (
            <TabsTab key={value} value={value} className="flex-1 text-xs">
              <Icon aria-hidden className="size-3.5" />
              {t(labelKey)}
              {total > 0 ? (
                <span className="text-muted-foreground tabular-nums">
                  {total > 999 ? "999+" : total}
                </span>
              ) : null}
            </TabsTab>
          );
        })}
      </TabsList>
    </Tabs>
  );
}
