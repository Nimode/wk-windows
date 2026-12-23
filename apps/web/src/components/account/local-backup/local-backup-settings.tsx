import { Archive, FolderOpen } from "lucide-react";
import { useState } from "react";
import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsRow } from "@/components/settings/settings-row";
import { SettingsSection } from "@/components/settings/settings-section";
import { Button } from "@/components/ui/button";
import { getApiUrl } from "@/fetchers/get-api-url";
import { toast } from "@/lib/toast";

export function LocalBackupSettings() {
  const [isCreatingBackup, setIsCreatingBackup] = useState(false);
  const [isOpeningFolder, setIsOpeningFolder] = useState(false);

  const handleCreateBackup = async () => {
    if (isCreatingBackup) return;
    setIsCreatingBackup(true);
    try {
      const response = await fetch(getApiUrl("standalone/create-backup"), {
        method: "POST",
        credentials: "include",
      });
      if (!response.ok) {
        throw new Error("备份失败");
      }
      toast.success("已完成本机数据与附件备份");
    } catch {
      toast.error("生成本地备份失败，请稍后重试");
    } finally {
      setIsCreatingBackup(false);
    }
  };

  const handleOpenBackupFolder = async () => {
    if (isOpeningFolder) return;
    setIsOpeningFolder(true);
    try {
      const response = await fetch(
        getApiUrl("standalone/open-backups-folder"),
        {
          method: "POST",
          credentials: "include",
        },
      );
      if (!response.ok) {
        throw new Error("无法打开目录");
      }
    } catch {
      toast.error("打开备份目录失败");
    } finally {
      setIsOpeningFolder(false);
    }
  };

  return (
    <SettingsSection title="数据备份">
      <SettingsCard>
        <SettingsRow
          icon={<Archive />}
          title="本机全量快照"
          description="一键备份当前所有项目、任务记录与本地附件文件。"
        >
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              loading={isOpeningFolder}
              onClick={() => void handleOpenBackupFolder()}
            >
              <FolderOpen className="size-3.5" />
              <span>打开备份目录</span>
            </Button>
            <Button
              type="button"
              size="sm"
              loading={isCreatingBackup}
              onClick={() => void handleCreateBackup()}
            >
              <span>立即备份</span>
            </Button>
          </div>
        </SettingsRow>
      </SettingsCard>
    </SettingsSection>
  );
}
