import type { MailActionResult } from "@/types/mail";

export type MailActionFailure = {
  accountId: string;
  count: number;
  errorCode: MailActionResult["outcomes"][number]["errorCode"];
  message: string | null;
};

export type MailActionSummary = {
  succeeded: number;
  failed: number;
  /** One entry per account, with the first reason that account gave. */
  failures: MailActionFailure[];
};

export function summarizeMailAction(
  result: MailActionResult,
): MailActionSummary {
  const failures = new Map<string, MailActionFailure>();
  let succeeded = 0;
  let failed = 0;

  for (const outcome of result.outcomes) {
    if (outcome.ok) {
      succeeded += outcome.count;
      continue;
    }
    failed += outcome.count;
    const existing = failures.get(outcome.accountId);
    if (existing) {
      existing.count += outcome.count;
    } else {
      failures.set(outcome.accountId, {
        accountId: outcome.accountId,
        count: outcome.count,
        errorCode: outcome.errorCode,
        message: outcome.message,
      });
    }
  }

  return { succeeded, failed, failures: [...failures.values()] };
}
