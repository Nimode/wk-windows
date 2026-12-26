import {
  Copy,
  ExternalLink,
  KeyRound,
  Pencil,
  Trash2,
  UserRound,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { VaultEntrySummary } from "@/types/vault";
import { entryUrlHost } from "./entry-url-host";
import { categoryLabel } from "./vault-categories";

type VaultEntryRowProps = {
  entry: VaultEntrySummary;
  projectName?: string;
  onCopyUsername: () => void;
  onCopyPassword: () => void;
  onOpenUrl: () => void;
  onEdit: () => void;
  onDelete: () => void;
};

export function VaultEntryRow({
  entry,
  projectName,
  onCopyUsername,
  onCopyPassword,
  onOpenUrl,
  onEdit,
  onDelete,
}: VaultEntryRowProps) {
  const { t } = useTranslation();
  const host = entryUrlHost(entry.url);

  const action = (
    label: string,
    Icon: typeof Copy,
    onClick: () => void,
    disabled = false,
  ) => (
    <Button
      type="button"
      size="icon-sm"
      variant="ghost"
      aria-label={`${label} · ${entry.name}`}
      title={label}
      disabled={disabled}
      onClick={onClick}
    >
      <Icon aria-hidden />
    </Button>
  );

  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5 hover:bg-muted/40">
      <KeyRound className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate font-medium text-sm">{entry.name}</span>
          <Badge variant="secondary">{categoryLabel(t, entry.category)}</Badge>
          {projectName ? <Badge variant="outline">{projectName}</Badge> : null}
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 text-muted-foreground text-xs">
          {entry.username ? (
            <span className="truncate">{entry.username}</span>
          ) : null}
          {host ? <span className="truncate">{host}</span> : null}
          {entry.tags.map((tag) => (
            <span key={tag}>#{tag}</span>
          ))}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-0.5">
        {action(
          t("vault:row.copyUsername"),
          UserRound,
          onCopyUsername,
          !entry.username,
        )}
        {action(t("vault:row.copyPassword"), Copy, onCopyPassword)}
        {action(t("vault:row.openUrl"), ExternalLink, onOpenUrl, !host)}
        {action(t("vault:row.edit"), Pencil, onEdit)}
        {action(t("vault:row.delete"), Trash2, onDelete)}
      </div>
    </li>
  );
}
