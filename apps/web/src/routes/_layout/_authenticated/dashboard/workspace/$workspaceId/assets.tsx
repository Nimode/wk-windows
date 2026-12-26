import { createFileRoute } from "@tanstack/react-router";
import { AssetsPage } from "@/components/assets/assets-page";

export const Route = createFileRoute(
  "/_layout/_authenticated/dashboard/workspace/$workspaceId/assets",
)({
  component: AssetsRoute,
});

function AssetsRoute() {
  const { workspaceId } = Route.useParams();
  return <AssetsPage workspaceId={workspaceId} />;
}
