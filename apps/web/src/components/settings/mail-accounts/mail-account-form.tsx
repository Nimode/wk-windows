import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import useCreateMailAccount from "@/hooks/mutations/mail/use-create-mail-account";
import useUpdateMailAccount from "@/hooks/mutations/mail/use-update-mail-account";
import type { MailAccount } from "@/types/mail";
import { MailAccountConnectionTest } from "./mail-account-connection-test";
import { MailAccountField } from "./mail-account-field";
import {
  applyEmail,
  applyProvider,
  canSubmitMailAccount,
  createMailAccountFormState,
  toCreateMailAccountRequest,
  toTestMailConnectionRequest,
  toUpdateMailAccountRequest,
} from "./mail-account-form-state";
import { MailAccountProviderField } from "./mail-account-provider-field";
import { MailAccountServerFields } from "./mail-account-server-fields";
import { MailAccountSyncFields } from "./mail-account-sync-fields";
import { MAIL_PROVIDER_PRESETS } from "./mail-provider-presets";

const SECRET_LABEL_KEYS = {
  password: "mail:accounts.password",
  authCode: "mail:accounts.passwordAuthCode",
  appPassword: "mail:accounts.passwordAppPassword",
} as const;

type MailAccountFormProps = {
  account?: MailAccount;
  onClose: () => void;
};

export function MailAccountForm({ account, onClose }: MailAccountFormProps) {
  const { t } = useTranslation();
  const emailId = useId();
  const labelId = useId();
  const passwordId = useId();
  const isEdit = Boolean(account);
  const [state, setState] = useState(() => createMailAccountFormState(account));
  // Once the user picks a provider, typing an address no longer changes it.
  const [providerPicked, setProviderPicked] = useState(isEdit);
  const { mutateAsync: create, isPending: creating } = useCreateMailAccount();
  const { mutateAsync: update, isPending: updating } = useUpdateMailAccount();
  const busy = creating || updating;
  const canSubmit = canSubmitMailAccount(state, isEdit);
  const secretKind = MAIL_PROVIDER_PRESETS[state.provider].secret;

  const submit = async () => {
    const saved = await (
      account
        ? update({ id: account.id, json: toUpdateMailAccountRequest(state) })
        : create(toCreateMailAccountRequest(state))
    ).then(
      () => true,
      () => false,
    );
    if (saved) onClose();
  };

  return (
    <form
      className="contents"
      onSubmit={(event) => {
        event.preventDefault();
        if (canSubmit && !busy) void submit();
      }}
    >
      <DialogHeader>
        <DialogTitle>
          {isEdit
            ? t("mail:accounts.dialogEditTitle")
            : t("mail:accounts.dialogAddTitle")}
        </DialogTitle>
        <DialogDescription>
          {t("mail:accounts.dialogDescription")}
        </DialogDescription>
      </DialogHeader>
      <DialogPanel className="space-y-4">
        <MailAccountProviderField
          value={state.provider}
          disabled={busy}
          onChange={(provider) => {
            setProviderPicked(true);
            setState((current) => applyProvider(current, provider));
          }}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <MailAccountField id={emailId} label={t("mail:accounts.email")}>
            <Input
              id={emailId}
              size="sm"
              type="email"
              autoComplete="off"
              spellCheck={false}
              required
              disabled={busy}
              value={state.email}
              onChange={(event) =>
                setState((current) =>
                  applyEmail(current, event.target.value, !providerPicked),
                )
              }
            />
          </MailAccountField>
          <MailAccountField id={labelId} label={t("mail:accounts.label")}>
            <Input
              id={labelId}
              size="sm"
              autoComplete="off"
              maxLength={100}
              disabled={busy}
              placeholder={t("mail:accounts.labelPlaceholder")}
              value={state.label}
              onChange={(event) =>
                setState((current) => ({
                  ...current,
                  label: event.target.value,
                }))
              }
            />
          </MailAccountField>
        </div>
        <MailAccountField
          id={passwordId}
          label={t(SECRET_LABEL_KEYS[secretKind])}
          hint={isEdit ? t("mail:accounts.passwordKeep") : undefined}
        >
          <Input
            id={passwordId}
            size="sm"
            type="password"
            autoComplete="new-password"
            required={!isEdit}
            disabled={busy}
            aria-describedby={isEdit ? `${passwordId}-hint` : undefined}
            value={state.password}
            onChange={(event) =>
              setState((current) => ({
                ...current,
                password: event.target.value,
              }))
            }
          />
        </MailAccountField>
        <MailAccountServerFields
          state={state}
          disabled={busy}
          onChange={setState}
        />
        <MailAccountSyncFields
          state={state}
          disabled={busy}
          onChange={setState}
        />
        <MailAccountConnectionTest
          request={toTestMailConnectionRequest(state, account?.id)}
          disabled={busy || !canSubmit}
        />
      </DialogPanel>
      <DialogFooter>
        <DialogClose
          disabled={busy}
          render={<Button type="button" variant="outline" />}
        >
          {t("common:actions.cancel")}
        </DialogClose>
        <Button type="submit" disabled={busy || !canSubmit}>
          {busy ? t("mail:accounts.saving") : t("mail:accounts.save")}
        </Button>
      </DialogFooter>
    </form>
  );
}
