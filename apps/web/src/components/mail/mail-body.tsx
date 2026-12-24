import { ImageIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import type { MailMessage } from "@/types/mail";
import { buildMailSrcdoc, hasRemoteImages } from "./build-mail-srcdoc";
import { MailNotice } from "./mail-notice";

type MailBodyProps = {
  message: Pick<
    MailMessage,
    "html" | "text" | "htmlTruncated" | "textTruncated" | "oversized"
  >;
};

/** Callers remount this per message, so remote images reset each time. */
export function MailBody({ message }: MailBodyProps) {
  const { t } = useTranslation();
  const [allowRemoteImages, setAllowRemoteImages] = useState(false);

  if (message.oversized)
    return <MailNotice>{t("mail:detail.oversized")}</MailNotice>;

  if (message.html) {
    const remote = hasRemoteImages(message.html);
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-2">
        {remote && !allowRemoteImages ? (
          <div className="flex flex-wrap items-center gap-2 rounded-lg bg-muted/50 px-3 py-1.5 text-muted-foreground text-xs">
            <span className="flex-1">
              {t("mail:detail.remoteImagesBlocked")}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => setAllowRemoteImages(true)}
            >
              <ImageIcon aria-hidden="true" />
              {t("mail:detail.showRemoteImages")}
            </Button>
          </div>
        ) : null}
        {message.htmlTruncated ? (
          <MailNotice>{t("mail:detail.htmlTruncated")}</MailNotice>
        ) : null}
        {/* No allow-scripts, forms, popups or top navigation. */}
        <iframe
          title={t("mail:detail.frameTitle")}
          sandbox=""
          referrerPolicy="no-referrer"
          srcDoc={buildMailSrcdoc(message.html, allowRemoteImages)}
          className="min-h-80 w-full flex-1 rounded-lg border border-border bg-white"
        />
      </div>
    );
  }

  if (message.text) {
    return (
      <div className="flex flex-col gap-2">
        {message.textTruncated ? (
          <MailNotice>{t("mail:detail.htmlTruncated")}</MailNotice>
        ) : null}
        <pre className="whitespace-pre-wrap break-words font-sans text-[13px] text-foreground leading-relaxed">
          {message.text}
        </pre>
      </div>
    );
  }

  return <MailNotice>{t("mail:detail.emptyBody")}</MailNotice>;
}
