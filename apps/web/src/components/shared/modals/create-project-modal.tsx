import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Check, Code, FileText, Layout, SquarePlusIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import icons from "@/constants/project-icons";
import type { ProjectTemplateOption } from "@/fetchers/project/create-project";
import useCreateProject from "@/hooks/mutations/project/use-create-project";
import { prefetchBoard } from "@/hooks/queries/task/prefetch-board";
import useActiveWorkspace from "@/hooks/queries/workspace/use-active-workspace";
import { cn } from "@/lib/cn";
import generateProjectSlug from "@/lib/generate-project-id";
import { toast } from "@/lib/toast";

type CreateProjectModalProps = {
  open: boolean;
  onClose: () => void;
};

type TemplateCardItem = {
  id: ProjectTemplateOption;
  title: string;
  summary: string;
  defaultIcon: string;
  defaultSlug: string;
  stages: string[];
  badge?: string;
  CardIcon: typeof FileText;
};

const PROJECT_TEMPLATES: TemplateCardItem[] = [
  {
    id: "bidding",
    title: "投标项目标准模板",
    summary: "内置分册归属、废标红线核查字段及 6 项标准审校清单",
    defaultIcon: "FileText",
    defaultSlug: "BID",
    stages: ["待拆解", "编写与备料", "交叉核对", "定稿待投递", "已开标归档"],
    badge: "推荐",
    CardIcon: FileText,
  },
  {
    id: "rnd",
    title: "研发推进模板",
    summary: "内置模块分类、目标版本字段与研发验收标准流程",
    defaultIcon: "Code",
    defaultSlug: "RND",
    stages: ["需求待办", "研发实现", "联调验收", "已发布"],
    CardIcon: Code,
  },
  {
    id: "blank",
    title: "通用空白项目",
    summary: "简洁四阶段看板，按需自由添加字段与任务",
    defaultIcon: "Layout",
    defaultSlug: "PRO",
    stages: ["待处理", "进行中", "待复核", "已完成"],
    CardIcon: Layout,
  },
];

function CreateProjectModal({ open, onClose }: CreateProjectModalProps) {
  const { t } = useTranslation();
  const [template, setTemplate] = useState<ProjectTemplateOption>("bidding");
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("BID");
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [selectedIcon, setSelectedIcon] = useState("FileText");
  const [iconPopoverOpen, setIconPopoverOpen] = useState(false);
  const [iconSearch, setIconSearch] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const queryClient = useQueryClient();
  const { data: workspace } = useActiveWorkspace();
  const { mutateAsync } = useCreateProject({
    name,
    slug,
    workspaceId: workspace?.id ?? "",
    icon: selectedIcon,
    template,
  });

  const SelectedIcon =
    icons[selectedIcon as keyof typeof icons] || icons.Layout;
  const filteredIcons = Object.entries(icons).filter(([iconName]) =>
    iconName.toLowerCase().includes(iconSearch.trim().toLowerCase()),
  );
  const navigate = useNavigate();

  const handleClose = () => {
    setTemplate("bidding");
    setName("");
    setSlug("BID");
    setSlugManuallyEdited(false);
    setSelectedIcon("FileText");
    setIconPopoverOpen(false);
    setIconSearch("");
    onClose();
  };

  const handleSelectTemplate = (nextTemplate: TemplateCardItem) => {
    setTemplate(nextTemplate.id);
    setSelectedIcon(nextTemplate.defaultIcon);
    if (!slugManuallyEdited) {
      const asciiSlug = generateProjectSlug(name);
      setSlug(asciiSlug || nextTemplate.defaultSlug);
    }
  };

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newName = e.target.value;
    setName(newName);
    if (!slugManuallyEdited) {
      const generated = generateProjectSlug(newName);
      const currentTpl =
        PROJECT_TEMPLATES.find((item) => item.id === template) ??
        PROJECT_TEMPLATES[0];
      setSlug(generated || currentTpl.defaultSlug);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !slug.trim()) return;

    setIsSubmitting(true);
    try {
      const { id } = await mutateAsync();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["projects"] }),
        prefetchBoard(queryClient, id),
      ]);

      await navigate({
        to: "/dashboard/workspace/$workspaceId/project/$projectId/board",
        params: {
          workspaceId: workspace?.id ?? "",
          projectId: id,
        },
      });

      toast.success("项目创建成功", { icon: SquarePlusIcon });
      handleClose();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("common:modals.createProject.errorToast"),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeTemplate =
    PROJECT_TEMPLATES.find((item) => item.id === template) ??
    PROJECT_TEMPLATES[0];

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-lg" showCloseButton={false}>
        <DialogHeader className="px-3 pt-4 pb-1 gap-1.5">
          <DialogTitle className="sr-only">
            {t("common:modals.createProject.title")}
          </DialogTitle>
          <Breadcrumb>
            <BreadcrumbList className="gap-1 text-xs">
              <BreadcrumbItem className="text-muted-foreground font-medium tracking-wide">
                {workspace?.name ||
                  t("common:modals.createProject.workspaceFallback")}
              </BreadcrumbItem>
              <BreadcrumbSeparator className="[&>svg]:size-3.5" />
              <BreadcrumbItem className="text-foreground font-medium">
                新建项目
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <DialogDescription className="sr-only">
            {t("common:modals.createProject.description")}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-3 px-3 pt-1">
            <div className="flex items-center gap-2.5">
              <Popover
                open={iconPopoverOpen}
                onOpenChange={(nextOpen) => {
                  setIconPopoverOpen(nextOpen);
                  if (!nextOpen) setIconSearch("");
                }}
                modal={true}
              >
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    className="h-9 w-9 shrink-0 p-0"
                    title={t("common:modals.createProject.pickIcon")}
                  >
                    <SelectedIcon className="h-4 w-4" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-64 p-2" align="start">
                  <div className="space-y-2">
                    <Input
                      value={iconSearch}
                      onChange={(e) => setIconSearch(e.target.value)}
                      placeholder={t("common:modals.createProject.searchIcons")}
                      className="h-8 text-base sm:text-xs"
                    />
                    <div className="max-h-[260px] overflow-y-auto pr-1">
                      <div className="grid grid-cols-6 gap-1.5">
                        {filteredIcons.map(([iconName, Icon]) => {
                          const isSelected = selectedIcon === iconName;
                          return (
                            <Button
                              key={iconName}
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setSelectedIcon(iconName);
                                setIconPopoverOpen(false);
                                setIconSearch("");
                              }}
                              className={cn(
                                "h-10 items-center justify-center rounded-md p-0",
                                isSelected &&
                                  "bg-sidebar-accent text-sidebar-accent-foreground",
                              )}
                              title={iconName}
                            >
                              <Icon className="h-4 w-4" />
                            </Button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </PopoverContent>
              </Popover>

              <Input
                unstyled
                value={name}
                onChange={handleNameChange}
                autoFocus
                placeholder="输入项目名称（例如：XX政务云平台投标项目）"
                className="w-full [&_[data-slot=input]]:h-auto [&_[data-slot=input]]:px-0 [&_[data-slot=input]]:py-1.5 [&_[data-slot=input]]:text-xl [&_[data-slot=input]]:leading-tight [&_[data-slot=input]]:font-semibold [&_[data-slot=input]]:tracking-tight [&_[data-slot=input]]:text-foreground [&_[data-slot=input]]:placeholder:text-muted-foreground/70 [&_[data-slot=input]]:outline-none"
                required
              />
            </div>

            <div className="space-y-2 pt-1">
              <div className="text-xs font-medium text-muted-foreground">
                选择项目模板
              </div>
              <div className="grid grid-cols-1 gap-2">
                {PROJECT_TEMPLATES.map((item) => {
                  const active = template === item.id;
                  const ItemIcon = item.CardIcon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectTemplate(item)}
                      className={cn(
                        "flex items-start gap-3 rounded-xl border p-3 text-left transition-colors",
                        active
                          ? "border-primary bg-primary/5"
                          : "border-border bg-background hover:bg-muted/40",
                      )}
                    >
                      <div
                        className={cn(
                          "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border",
                          active
                            ? "border-primary/30 bg-primary text-primary-foreground"
                            : "border-border bg-muted/50 text-muted-foreground",
                        )}
                      >
                        <ItemIcon className="size-4" />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-sm text-foreground">
                            {item.title}
                          </span>
                          {item.badge ? (
                            <span className="rounded-md bg-primary/15 px-1.5 py-0.5 font-medium text-[11px] text-primary">
                              {item.badge}
                            </span>
                          ) : null}
                        </div>
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          {item.summary}
                        </p>
                      </div>
                      <div
                        className={cn(
                          "mt-1 flex size-4 shrink-0 items-center justify-center rounded-full border",
                          active
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-muted-foreground/30",
                        )}
                      >
                        {active ? <Check className="size-2.5" /> : null}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px] text-muted-foreground">
                <span className="font-medium">预置阶段：</span>
                {activeTemplate.stages.map((stage, index) => (
                  <span key={stage} className="inline-flex items-center gap-1">
                    <span className="rounded bg-muted px-1.5 py-0.5 text-foreground/85">
                      {stage}
                    </span>
                    {index < activeTemplate.stages.length - 1 ? (
                      <span className="text-muted-foreground/60">→</span>
                    ) : null}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-3 px-3">
            <div className="flex items-center gap-3 p-2.5 rounded-xl bg-muted/50 border border-border">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  项目代号
                </span>
                <Input
                  id="project-key"
                  value={slug}
                  onChange={(e) => {
                    setSlugManuallyEdited(true);
                    setSlug(
                      e.target.value
                        .toUpperCase()
                        .replace(/[^A-Z0-9]/g, "")
                        .slice(0, 8),
                    );
                  }}
                  placeholder="BID"
                  maxLength={8}
                  className="w-20 h-7 text-center font-semibold text-sm bg-background border-border rounded-lg"
                  required
                />
              </div>
              <div className="flex-1 text-xs text-muted-foreground">
                任务编号前缀示例：{slug || "BID"}-1
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              onClick={handleClose}
              variant="outline"
              size="sm"
              className="border-border text-foreground hover:bg-accent"
            >
              {t("common:actions.cancel")}
            </Button>
            <Button
              type="submit"
              disabled={!name.trim() || !slug.trim()}
              loading={isSubmitting}
              size="sm"
              className="bg-primary hover:bg-primary/90 disabled:opacity-50"
            >
              {t("common:modals.createProject.createButton")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default CreateProjectModal;
