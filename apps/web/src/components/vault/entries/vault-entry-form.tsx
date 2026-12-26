import { Wand2 } from "lucide-react";
import { type FormEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DialogClose, DialogFooter, DialogPanel } from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import useSaveVaultEntry from "@/hooks/mutations/vault/use-save-vault-entry";
import { toast } from "@/lib/toast";
import {
  applySecretChange,
  encryptSecret,
  type VaultSecret,
} from "../crypto/vault-secret";
import { PasswordStrengthMeter } from "../fields/password-strength-meter";
import { VaultPasswordInput } from "../fields/vault-password-input";
import { requireVaultKey } from "../session/vault-session";
import {
  ENTRY_LIMITS,
  type EntryFormProblem,
  type EntryFormValues,
  entryFormProblem,
  entryPlainFields,
} from "./entry-form-values";
import { EntryCategoryField } from "./entry-category-field";
import { EntryProjectField } from "./entry-project-field";
import { PasswordGeneratorPanel } from "./password-generator-panel";
import { PasswordHistoryList } from "./password-history-list";

const PROBLEM_KEYS = {
  nameRequired: "vault:dialog.problems.nameRequired",
  categoryRequired: "vault:dialog.problems.categoryRequired",
  urlInvalid: "vault:dialog.problems.urlInvalid",
  tooManyTags: "vault:dialog.problems.tooManyTags",
  tagTooLong: "vault:dialog.problems.tagTooLong",
} as const satisfies Record<EntryFormProblem, string>;

type VaultEntryFormProps = {
  workspaceId: string;
  entryId?: string;
  initial: EntryFormValues;
  previousSecret: VaultSecret;
  onSaved: () => void;
};

export function VaultEntryForm({
  workspaceId,
  entryId,
  initial,
  previousSecret,
  onSaved,
}: VaultEntryFormProps) {
  const { t } = useTranslation();
  const [values, setValues] = useState(initial);
  const [showGenerator, setShowGenerator] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [encrypting, setEncrypting] = useState(false);
  const { mutateAsync: save, isPending } = useSaveVaultEntry();
  const problem = entryFormProblem(values);
  const busy = encrypting || isPending;

  const set = <K extends keyof EntryFormValues>(
    key: K,
    value: EntryFormValues[K],
  ) => setValues((previous) => ({ ...previous, [key]: value }));

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
    if (problem || busy) return;
    setEncrypting(true);
    try {
      const secret = applySecretChange(
        previousSecret,
        { password: values.password, notes: values.notes },
        new Date(),
      );
      const ciphertext = await encryptSecret(requireVaultKey(), secret);
      const fields = entryPlainFields(values);
      if (entryId) {
        await save({ id: entryId, update: { ...fields, secret: ciphertext } });
      } else {
        await save({ create: { ...fields, workspaceId, secret: ciphertext } });
      }
      toast.success(t("vault:toast.saved"));
      onSaved();
    } catch {
      toast.error(t("vault:toast.saveFailed"));
    } finally {
      setEncrypting(false);
    }
  };

  return (
    <form className="contents" onSubmit={handleSubmit} noValidate>
      <DialogPanel>
        <div className="flex flex-col gap-4">
          <Field>
            <FieldLabel htmlFor="vault-entry-name">
              {t("vault:dialog.name")}
            </FieldLabel>
            <Input
              id="vault-entry-name"
              autoComplete="off"
              required
              autoFocus
              maxLength={ENTRY_LIMITS.name}
              value={values.name}
              onChange={(event) => set("name", event.target.value)}
            />
          </Field>
          <EntryCategoryField
            category={values.category}
            customCategory={values.customCategory}
            onCategoryChange={(value) => set("category", value)}
            onCustomCategoryChange={(value) => set("customCategory", value)}
          />
          <Field>
            <FieldLabel htmlFor="vault-entry-username">
              {t("vault:dialog.username")}
            </FieldLabel>
            <Input
              id="vault-entry-username"
              autoComplete="off"
              spellCheck={false}
              maxLength={ENTRY_LIMITS.username}
              value={values.username}
              onChange={(event) => set("username", event.target.value)}
            />
          </Field>
          <Field>
            <div className="flex items-center justify-between">
              <FieldLabel htmlFor="vault-entry-password">
                {t("vault:dialog.password")}
              </FieldLabel>
              <Button
                type="button"
                size="xs"
                variant="ghost"
                aria-expanded={showGenerator}
                onClick={() => setShowGenerator((open) => !open)}
              >
                <Wand2 aria-hidden />
                {t("vault:dialog.generate")}
              </Button>
            </div>
            <VaultPasswordInput
              id="vault-entry-password"
              value={values.password}
              onChange={(value) => set("password", value)}
            />
            <PasswordStrengthMeter password={values.password} />
          </Field>
          {showGenerator ? (
            <PasswordGeneratorPanel
              onUse={(password) => {
                set("password", password);
                setShowGenerator(false);
              }}
            />
          ) : null}
          <Field>
            <FieldLabel htmlFor="vault-entry-url">
              {t("vault:dialog.url")}
            </FieldLabel>
            <Input
              id="vault-entry-url"
              type="url"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              placeholder="https://"
              maxLength={ENTRY_LIMITS.url}
              value={values.url}
              onChange={(event) => set("url", event.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="vault-entry-notes">
              {t("vault:dialog.notes")}
            </FieldLabel>
            <Textarea
              id="vault-entry-notes"
              rows={3}
              autoComplete="off"
              value={values.notes}
              onChange={(event) => set("notes", event.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="vault-entry-tags">
              {t("vault:dialog.tags")}
            </FieldLabel>
            <Input
              id="vault-entry-tags"
              autoComplete="off"
              placeholder={t("vault:dialog.tagsHint")}
              value={values.tags}
              onChange={(event) => set("tags", event.target.value)}
            />
          </Field>
          <EntryProjectField
            workspaceId={workspaceId}
            projectId={values.projectId}
            onChange={(value) => set("projectId", value)}
          />
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={values.autoTypeSubmit}
              onCheckedChange={(checked) =>
                set("autoTypeSubmit", checked === true)
              }
            />
            {t("vault:dialog.autoTypeSubmit")}
          </label>
          <PasswordHistoryList history={previousSecret.history} />
          {submitted && problem ? (
            <p role="alert" className="text-destructive text-sm">
              {t(PROBLEM_KEYS[problem], {
                max: ENTRY_LIMITS.tags,
                length: ENTRY_LIMITS.tag,
              })}
            </p>
          ) : null}
        </div>
      </DialogPanel>
      <DialogFooter>
        <DialogClose
          render={<Button type="button" variant="outline" />}
          disabled={busy}
        >
          {t("common:actions.cancel")}
        </DialogClose>
        <Button type="submit" disabled={busy}>
          {busy ? t("vault:dialog.saving") : t("vault:dialog.save")}
        </Button>
      </DialogFooter>
    </form>
  );
}
