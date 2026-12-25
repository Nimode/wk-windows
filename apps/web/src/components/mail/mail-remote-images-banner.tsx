import { ImageIcon, ShieldCheckIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import useAddMailTrustedSender from "@/hooks/mutations/mail/use-add-mail-trusted-sender";

type MailRemoteImagesBannerProps = {
  sender: string | null;
  onShowOnce: () => void;
};

export function MailRemoteImagesBanner({
  sender,
  onShowOnce,
}: MailRemoteImagesBannerProps) {
  const { t } = useTranslation();
  const { mutate: trust, isPending } = useAddMailTrustedSender();
  const address = sender?.trim().toLowerCase() || null;

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg bg-muted/50 px-3 py-1.5 text-muted-foreground text-xs">
      <span className="flex-1">{t("mail:detail.remoteImagesBlocked")}</span>
      <Button type="button" variant="ghost" size="xs" onClick={onShowOnce}>
        <ImageIcon aria-hidden="true" />
        {t("mail:detail.showRemoteImages")}
      </Button>
      {address ? (
        <Button
          type="button"
          variant="ghost"
          size="xs"
          disabled={isPending}
          // The message refetches with the sender trusted; show them now.
          onClick={() => trust(address, { onSuccess: onShowOnce })}
        >
          <ShieldCheckIcon aria-hidden="true" />
          {t("mail:detail.alwaysShowFrom", { sender: address })}
        </Button>
      ) : null}
    </div>
  );
}
