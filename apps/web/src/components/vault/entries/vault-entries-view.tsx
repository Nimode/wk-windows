import { Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ConfirmDialog } from "@/components/settings/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import useDeleteVaultEntry from "@/hooks/mutations/vault/use-delete-vault-entry";
import useGetProjects from "@/hooks/queries/project/use-get-projects";
import useVaultEntries from "@/hooks/queries/vault/use-vault-entries";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { toast } from "@/lib/toast";
import type { VaultEntryFilters, VaultEntrySummary } from "@/types/vault";
import { FilterSelect } from "./filter-select";
import { useVaultEntryActions } from "./use-vault-entry-actions";
import { categoryLabel, VAULT_CATEGORIES } from "./vault-categories";
import { VaultEntryDialog } from "./vault-entry-dialog";
import { VaultEntryRow } from "./vault-entry-row";

type Editing = { entryId?: string } | null;

export function VaultEntriesView({ workspaceId }: { workspaceId: string }) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Omit<VaultEntryFilters, "q">>({});
  const [editing, setEditing] = useState<Editing>(null);
  const [deleting, setDeleting] = useState<VaultEntrySummary>();
  const q = useDebouncedValue(search.trim(), 200);
  const query = useMemo(
    () => ({ ...filters, q: q || undefined }),
    [filters, q],
  );
  const { data, isPending, isError } = useVaultEntries(workspaceId, query);
  // The unfiltered list supplies the tag and custom category choices.
  const { data: everything } = useVaultEntries(workspaceId);
  const { data: projects = [] } = useGetProjects({ workspaceId });
  const { mutate: remove, isPending: removing } = useDeleteVaultEntry();
  const actions = useVaultEntryActions();

  const projectNames = new Map(projects.map((p) => [p.id, p.name]));
  const allItems = everything?.items ?? [];
  const categories = [
    ...new Set([...VAULT_CATEGORIES, ...allItems.map((item) => item.category)]),
  ];
  const tags = [...new Set(allItems.flatMap((item) => item.tags))].sort();
  const items = data?.items ?? [];
  const filtered = Boolean(
    q || filters.category || filters.tag || filters.projectId,
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-48 flex-1">
          <Search
            className="-translate-y-1/2 pointer-events-none absolute top-1/2 left-2.5 size-4 text-muted-foreground"
            aria-hidden
          />
          <Input
            type="search"
            aria-label={t("vault:entries.search")}
            placeholder={t("vault:entries.search")}
            autoComplete="off"
            className="[&_input]:ps-8"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <FilterSelect
          label={t("vault:filters.category")}
          value={filters.category}
          options={categories.map((value) => ({
            value,
            label: categoryLabel(t, value),
          }))}
          onChange={(category) => setFilters((f) => ({ ...f, category }))}
        />
        <FilterSelect
          label={t("vault:filters.tag")}
          value={filters.tag}
          options={tags.map((tag) => ({ value: tag, label: `#${tag}` }))}
          onChange={(tag) => setFilters((f) => ({ ...f, tag }))}
        />
        <FilterSelect
          label={t("vault:filters.project")}
          value={filters.projectId}
          options={projects.map((p) => ({ value: p.id, label: p.name }))}
          onChange={(projectId) => setFilters((f) => ({ ...f, projectId }))}
        />
        <Button type="button" onClick={() => setEditing({})}>
          <Plus aria-hidden />
          {t("vault:entries.add")}
        </Button>
      </div>

      {isError ? (
        <p role="alert" className="text-destructive text-sm">
          {t("vault:entries.loadError")}
        </p>
      ) : isPending ? (
        <p role="status" className="text-muted-foreground text-sm">
          {t("vault:dialog.loading")}
        </p>
      ) : items.length === 0 ? (
        <p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground text-sm">
          {filtered
            ? t("vault:entries.emptyFiltered")
            : t("vault:entries.empty")}
        </p>
      ) : (
        <ul
          aria-label={t("vault:tabs.credentials")}
          className="flex flex-col divide-y rounded-lg border"
        >
          {items.map((entry) => (
            <VaultEntryRow
              key={entry.id}
              entry={entry}
              projectName={
                entry.projectId ? projectNames.get(entry.projectId) : undefined
              }
              onCopyUsername={() => void actions.copyUsername(entry)}
              onCopyPassword={() => void actions.copyPassword(entry)}
              onOpenUrl={() => void actions.openUrl(entry)}
              onEdit={() => setEditing({ entryId: entry.id })}
              onDelete={() => setDeleting(entry)}
            />
          ))}
        </ul>
      )}

      {editing ? (
        <VaultEntryDialog
          key={editing.entryId ?? "new"}
          workspaceId={workspaceId}
          entryId={editing.entryId}
          onClose={() => setEditing(null)}
        />
      ) : null}
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) setDeleting(undefined);
        }}
        title={t("vault:delete.title")}
        description={t("vault:delete.description", { name: deleting?.name })}
        confirmLabel={t("vault:delete.confirm")}
        pending={removing}
        onConfirm={() => {
          if (!deleting) return;
          const target = deleting;
          setDeleting(undefined);
          remove(target.id, {
            onSuccess: () => toast.success(t("vault:toast.deleted")),
            onError: () => toast.error(t("vault:toast.deleteFailed")),
          });
        }}
      />
    </div>
  );
}
