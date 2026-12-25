import { createFileRoute } from "@tanstack/react-router";
import { QuickNotesPage } from "@/components/quick-notes/quick-notes-page";

// Quick notes belong to the user, not the workspace; the route only sits under
// the workspace layout so the sidebar stays in place.
export const Route = createFileRoute(
  "/_layout/_authenticated/dashboard/workspace/$workspaceId/quick-notes",
)({
  component: QuickNotesRoute,
});

function QuickNotesRoute() {
  const { workspaceId } = Route.useParams();
  return <QuickNotesPage workspaceId={workspaceId} />;
}
