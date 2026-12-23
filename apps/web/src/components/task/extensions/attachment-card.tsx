import {
  AttachmentCard as AttachmentCardNode,
  isValidUrl,
} from "@kaneo/editor";
import type { NodeViewProps } from "@tiptap/react";
import { NodeViewWrapper, ReactNodeViewRenderer } from "@tiptap/react";
import { ExternalLink, FileText } from "lucide-react";
import type { MouseEvent } from "react";
import { getApiUrl } from "@/fetchers/get-api-url";
import { toast } from "@/lib/toast";

function formatBytes(size: number) {
  if (!Number.isFinite(size) || size <= 0) return "";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  if (size < 1024 * 1024 * 1024)
    return `${(size / (1024 * 1024)).toFixed(2)} MB`;
  return `${(size / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function getFileBadge(filename: string): string {
  const parts = filename.trim().split(".");
  if (parts.length < 2) return "附件";
  const ext = parts.pop()?.trim().toUpperCase() || "";
  return ext && ext.length <= 8 ? ext : "附件";
}

function extractAssetId(url: string): string | null {
  const match = /\/api\/asset\/([a-zA-Z0-9_-]+)/.exec(url);
  return match?.[1] ?? null;
}

function AttachmentCardView({ node }: NodeViewProps) {
  const rawUrl = String(node.attrs.url || "");
  const url = isValidUrl(rawUrl) ? rawUrl : "";
  const filename = String(node.attrs.filename || "未命名附件");
  const size = Number(node.attrs.size || 0);
  const assetId = extractAssetId(url);
  const badge = getFileBadge(filename);
  const sizeText = formatBytes(size);

  const handleOpenInLocalApp = async (e: MouseEvent<HTMLAnchorElement>) => {
    if (!assetId) return;
    e.preventDefault();
    try {
      const res = await fetch(
        getApiUrl(`standalone/open-asset/${encodeURIComponent(assetId)}`),
        {
          method: "POST",
          credentials: "include",
        },
      );
      if (!res.ok) {
        window.open(url, "_blank", "noopener,noreferrer");
      }
    } catch {
      toast.error("打开本地文件失败");
    }
  };

  return (
    <NodeViewWrapper as="span" className="kaneo-attachment-node">
      <a
        href={url || undefined}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => void handleOpenInLocalApp(e)}
        className="kaneo-attachment-card group"
        title={`点击使用本机默认软件打开：${filename}`}
      >
        <span className="kaneo-attachment-card-icon">
          <FileText className="size-4" />
        </span>
        <span className="kaneo-attachment-card-content">
          <span className="kaneo-attachment-card-title">{filename}</span>
          <span className="kaneo-attachment-card-meta">
            {badge}
            {sizeText ? ` · ${sizeText}` : ""}
            {assetId ? " · 点击本地打开" : ""}
          </span>
        </span>
        {assetId ? (
          <ExternalLink className="ml-1 size-3.5 shrink-0 text-muted-foreground opacity-60 group-hover:opacity-100 transition-opacity" />
        ) : null}
      </a>
    </NodeViewWrapper>
  );
}

export const AttachmentCard = AttachmentCardNode.extend({
  addNodeView() {
    return ReactNodeViewRenderer(AttachmentCardView);
  },
});
