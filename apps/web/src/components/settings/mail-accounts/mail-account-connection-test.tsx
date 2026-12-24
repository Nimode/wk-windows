import { CircleCheckIcon, CircleAlertIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { mailErrorKey } from "@/components/mail/mail-copy-keys";
import { Button } from "@/components/ui/button";
import useTestMailConnection from "@/hooks/mutations/mail/use-test-mail-connection";
import type { TestMailConnectionRequest } from "@/types/mail";

type MailAccountConnectionTestProps = {
  request: TestMailConnectionRequest;
  disabled?: boolean;
};

export function MailAccountConnectionTest({
  request,
  disabled,
}: MailAccountConnectionTestProps) {
  const { t } = useTranslation();
  const { mutate, data, error, isPending, reset } = useTestMailConnection();
  const failed = data && !data.ok;

  return (
    <div className="flex flex-col gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="self-start"
        disabled={disabled || isPending}
        onClick={() => {
          reset();
          mutate(request);
        }}
      >
        {isPending
          ? t("mail:accounts.testing")
          : t("mail:accounts.testConnection")}
      </Button>
      <div role="status" aria-live="polite" className="text-xs">
        {data?.ok ? (
          <p className="flex items-center gap-1.5 text-success-foreground">
            <CircleCheckIcon aria-hidden="true" className="size-3.5" />
            {t("mail:accounts.testOk")}
          </p>
        ) : null}
        {failed || error ? (
          <div className="flex items-start gap-1.5 text-destructive-foreground">
            <CircleAlertIcon
              aria-hidden="true"
              className="mt-0.5 size-3.5 shrink-0"
            />
            <div className="min-w-0 space-y-0.5">
              <p>
                {failed
                  ? t(mailErrorKey(data.errorCode))
                  : (error?.message ?? t(mailErrorKey("unknown")))}
              </p>
              {failed && data.message ? (
                <p className="break-words text-muted-foreground">
                  {data.message}
                </p>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
