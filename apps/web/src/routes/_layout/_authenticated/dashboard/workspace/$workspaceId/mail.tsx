import { createFileRoute } from "@tanstack/react-router";
import { useCallback } from "react";
import { MailPage } from "@/components/mail/mail-page";
import { parseMailSearch } from "@/components/mail/mail-search";

// Mail belongs to the user, not the workspace; the route only sits under the
// workspace layout so the sidebar stays in place.
export const Route = createFileRoute(
  "/_layout/_authenticated/dashboard/workspace/$workspaceId/mail",
)({
  validateSearch: parseMailSearch,
  component: MailRoute,
});

function MailRoute() {
  const { account, message } = Route.useSearch();
  const navigate = Route.useNavigate();
  const redirect = useCallback(
    (accountId: string) =>
      void navigate({ search: { account: accountId }, replace: true }),
    [navigate],
  );

  return (
    <MailPage
      requestedAccountId={account}
      requestedMessageId={message}
      onRedirect={redirect}
    />
  );
}
