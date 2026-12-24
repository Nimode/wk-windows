import { Link } from "@tanstack/react-router";
import { MailIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";

export function MailNoAccounts() {
  const { t } = useTranslation();

  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
      <div
        aria-hidden="true"
        className="flex size-10 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground"
      >
        <MailIcon className="size-[18px]" />
      </div>
      <div className="max-w-sm space-y-1">
        <p className="font-medium text-sm">{t("mail:page.noAccountsTitle")}</p>
        <p className="text-muted-foreground text-xs">
          {t("mail:page.noAccountsDescription")}
        </p>
      </div>
      <Button
        size="sm"
        render={<Link to="/dashboard/settings/account/mail-accounts" />}
      >
        {t("mail:page.addAccount")}
      </Button>
    </div>
  );
}
