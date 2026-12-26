import { useTranslation } from "react-i18next";
import WorkspaceLayout from "@/components/common/workspace-layout";
import PageTitle from "@/components/page-title";
import { VaultLockStatus } from "@/components/vault/vault-lock-status";
import { VaultPanel } from "@/components/vault/vault-panel";

type AssetsPageProps = { workspaceId: string };

/**
 * Asset management. Accounts and passwords are the only asset type for now;
 * the tab list is where later types will go.
 */
export function AssetsPage({ workspaceId }: AssetsPageProps) {
  const { t } = useTranslation();

  return (
    <>
      <PageTitle title={t("vault:title")} />
      <WorkspaceLayout
        title={t("vault:title")}
        headerActions={<VaultLockStatus />}
      >
        <div className="h-full min-h-0 overflow-y-auto">
          <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-4 py-6 lg:px-8">
            <div
              role="tablist"
              aria-label={t("vault:tabs.label")}
              className="inline-flex w-fit items-center gap-0.5 rounded-lg bg-muted/70 p-0.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected
                id="assets-tab-credentials"
                aria-controls="assets-panel-credentials"
                className="flex min-h-6.5 items-center rounded-md bg-background px-2.5 font-medium text-[13px] text-foreground shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {t("vault:tabs.credentials")}
              </button>
            </div>
            <div
              role="tabpanel"
              id="assets-panel-credentials"
              aria-labelledby="assets-tab-credentials"
            >
              <VaultPanel workspaceId={workspaceId} />
            </div>
          </div>
        </div>
      </WorkspaceLayout>
    </>
  );
}
