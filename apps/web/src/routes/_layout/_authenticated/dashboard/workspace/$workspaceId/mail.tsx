import { createFileRoute } from "@tanstack/react-router";
import { MailPage } from "@/components/mail/mail-page";

// Mail belongs to the user, not the workspace; the route only sits under the
// workspace layout so the sidebar stays in place.
export const Route = createFileRoute(
  "/_layout/_authenticated/dashboard/workspace/$workspaceId/mail",
)({
  component: MailPage,
});
