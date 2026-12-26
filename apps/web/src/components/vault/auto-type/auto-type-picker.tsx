import { Keyboard } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { DialogFooter, DialogPanel } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import useVaultEntries from "@/hooks/queries/vault/use-vault-entries";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { toast } from "@/lib/toast";
import { decryptVaultEntry } from "../entries/use-decrypted-vault-entry";
import { entryUrlHost } from "../entries/entry-url-host";
import { performAutoType } from "./auto-type-bridge";
import { rankEntriesForTitle } from "./rank-entries-for-title";

type AutoTypePickerProps = {
  workspaceId: string;
  requestId: string;
  title: string;
  onDone: () => void;
  onCancel: () => void;
};

/**
 * Best matches first, but nothing is preselected: the user picks an entry
 * and confirms the target window before anything is typed.
 */
export function AutoTypePicker({
  workspaceId,
  requestId,
  title,
  onDone,
  onCancel,
}: AutoTypePickerProps) {
  const { t } = useTranslation();
  const groupName = useId();
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string>();
  const [typing, setTyping] = useState(false);
  const q = useDebouncedValue(search.trim(), 200);
  const { data, isPending } = useVaultEntries(workspaceId, {
    q: q || undefined,
  });
  const ranked = rankEntriesForTitle(data?.items ?? [], title);
  const selected = ranked.find((entry) => entry.id === selectedId);
  const target = title || t("vault:autoType.untitled");

  const confirm = async () => {
    if (!selected || typing) return;
    setTyping(true);
    try {
      const { entry, secret } = await decryptVaultEntry(selected.id);
      await performAutoType({
        requestId,
        username: entry.username,
        password: secret.password,
        submit: entry.autoTypeSubmit,
      });
      toast.success(t("vault:autoType.success"));
      onDone();
    } catch (cause) {
      toast.error(t("vault:autoType.failed"), {
        description: typeof cause === "string" ? cause : undefined,
      });
      // The shell forgets the target after one attempt.
      onDone();
    } finally {
      setTyping(false);
    }
  };

  return (
    <>
      <DialogPanel>
        <div className="flex flex-col gap-3">
          <Input
            type="search"
            aria-label={t("vault:autoType.search")}
            placeholder={t("vault:autoType.search")}
            autoComplete="off"
            autoFocus
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          {isPending ? (
            <p role="status" className="text-muted-foreground text-sm">
              {t("vault:dialog.loading")}
            </p>
          ) : ranked.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              {t("vault:autoType.empty")}
            </p>
          ) : (
            <div
              role="radiogroup"
              aria-label={t("vault:autoType.choose")}
              className="flex max-h-72 flex-col divide-y overflow-y-auto rounded-md border"
            >
              {ranked.map((entry) => (
                <label
                  key={entry.id}
                  aria-label={entry.name}
                  className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-muted/40 has-checked:bg-accent"
                >
                  <input
                    type="radio"
                    name={groupName}
                    value={entry.id}
                    checked={selectedId === entry.id}
                    onChange={() => setSelectedId(entry.id)}
                    className="accent-primary"
                  />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-medium">{entry.name}</span>
                    <span className="truncate text-muted-foreground text-xs">
                      {[entry.username, entryUrlHost(entry.url)]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          )}
        </div>
      </DialogPanel>
      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={typing}
        >
          {t("common:actions.cancel")}
        </Button>
        <Button
          type="button"
          disabled={!selected || typing}
          onClick={() => void confirm()}
          className="max-w-full"
        >
          <Keyboard aria-hidden />
          <span className="truncate">
            {t("vault:autoType.confirm", { title: target })}
          </span>
        </Button>
      </DialogFooter>
    </>
  );
}
