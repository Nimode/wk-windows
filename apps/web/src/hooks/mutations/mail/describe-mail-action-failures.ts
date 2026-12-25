import i18n from "i18next";
import { mailErrorKey } from "@/components/mail/mail-copy-keys";
import type { MailAccount } from "@/types/mail";
import type { MailActionSummary } from "./summarize-mail-action";

/** One line per failed account: its label, the reason and the server's words. */
export function describeMailActionFailures(
  summary: MailActionSummary,
  accounts: readonly MailAccount[] | undefined,
): string {
  return summary.failures
    .map((failure) => {
      const label =
        accounts?.find((account) => account.id === failure.accountId)?.label ??
        "";
      const reason = i18n.t(mailErrorKey(failure.errorCode));
      const detail = failure.message
        ? i18n.t("mail:actions.serverReason", { message: failure.message })
        : "";
      return [label && `${label}:`, reason, detail].filter(Boolean).join(" ");
    })
    .join("\n");
}
