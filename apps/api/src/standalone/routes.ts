import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import type { OpenAPIHono } from "@hono/zod-openapi";
import { asc, eq, sql } from "drizzle-orm";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import type { ApiEnvironment } from "../api-environment";
import db, { exportPgliteDataArchive, schema } from "../database";
import {
  InvalidUploadedAssetError,
  resolveLocalObjectPaths,
  verifySignedLocalUploadToken,
  writeLocalUploadedBody,
} from "../storage/s3";
import { authorizeAssetAccess } from "../utils/authorize-asset-access";
import { nonAnonymousUser } from "../utils/instance-bootstrap";
import {
  getAttachmentsDir,
  getBackupsDir,
  getOpenedAssetsDir,
  getStandaloneDataDir,
} from "./paths";

function sanitizeDisplayFilename(filename: string): string {
  const cleaned = filename
    .normalize("NFC")
    .replace(/[<>:"/\\|?*\x00-\x1F]+/g, "_")
    .trim();
  return cleaned || "附件文件";
}

function openWithSystemDefault(targetPath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const resolved = path.resolve(targetPath);
    let child: ReturnType<typeof spawn>;

    if (process.platform === "win32") {
      child = spawn("explorer.exe", [resolved], {
        detached: true,
        stdio: "ignore",
        windowsHide: true,
      });
    } else if (process.platform === "darwin") {
      child = spawn("open", [resolved], {
        detached: true,
        stdio: "ignore",
      });
    } else {
      child = spawn("xdg-open", [resolved], {
        detached: true,
        stdio: "ignore",
      });
    }

    child.once("error", reject);
    child.unref();
    resolve();
  });
}

function formatBackupTimestamp(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}_${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

export function registerPublicStandaloneRoutes(
  api: OpenAPIHono<ApiEnvironment>,
) {
  const publicStandalone = new Hono<ApiEnvironment>();

  publicStandalone.get("/info", async (c) => {
    const [primaryUser] = await db
      .select({
        email: schema.userTable.email,
        name: schema.userTable.name,
      })
      .from(schema.userTable)
      .where(nonAnonymousUser)
      .orderBy(asc(schema.userTable.createdAt), asc(schema.userTable.id))
      .limit(1);

    return c.json({
      standalone: true,
      appName: "WK",
      unlockEmail: primaryUser?.email ?? "local@wk.app",
      adminName: primaryUser?.name ?? "本机管理员",
    });
  });

  publicStandalone.put("/upload/:token", async (c) => {
    const token = c.req.param("token");
    const payload = verifySignedLocalUploadToken(token);
    if (!payload) {
      throw new HTTPException(403, {
        message: "上传凭证已过期或无效，请重试。",
      });
    }

    try {
      const { etag } = await writeLocalUploadedBody(payload, c.req.raw.body);
      return new Response(null, {
        status: 200,
        headers: {
          ETag: etag,
          "Cache-Control": "no-store",
        },
      });
    } catch (error) {
      if (error instanceof InvalidUploadedAssetError) {
        throw new HTTPException(400, { message: error.message });
      }
      console.error("Failed to save local upload:", error);
      throw new HTTPException(500, { message: "保存本地附件失败" });
    }
  });

  api.route("/standalone", publicStandalone);
}

export function registerAuthenticatedStandaloneRoutes(
  api: OpenAPIHono<ApiEnvironment>,
) {
  const authedStandalone = new Hono<ApiEnvironment>();

  authedStandalone.post("/open-asset/:id", async (c) => {
    const assetId = c.req.param("id");
    const [asset] = await db
      .select({
        id: schema.assetTable.id,
        objectKey: schema.assetTable.objectKey,
        mimeType: schema.assetTable.mimeType,
        filename: schema.assetTable.filename,
        surface: schema.assetTable.surface,
        createdBy: schema.assetTable.createdBy,
        workspaceId: schema.assetTable.workspaceId,
        projectId: schema.assetTable.projectId,
        isPublic: schema.projectTable.isPublic,
        workspaceArchived: sql<boolean>`${schema.workspaceTable.archivedAt} is not null`,
      })
      .from(schema.assetTable)
      .innerJoin(
        schema.projectTable,
        eq(schema.assetTable.projectId, schema.projectTable.id),
      )
      .innerJoin(
        schema.workspaceTable,
        eq(schema.projectTable.workspaceId, schema.workspaceTable.id),
      )
      .where(eq(schema.assetTable.id, assetId))
      .limit(1);

    if (!asset) {
      throw new HTTPException(404, { message: "未找到该附件" });
    }

    await authorizeAssetAccess(c, asset);

    const { filePath } = resolveLocalObjectPaths(asset.objectKey);
    if (!existsSync(filePath)) {
      throw new HTTPException(404, { message: "本地附件文件不存在" });
    }

    const slotDir = path.join(getOpenedAssetsDir(), asset.id.slice(0, 12));
    await fs.mkdir(slotDir, { recursive: true });
    const friendlyPath = path.join(
      slotDir,
      sanitizeDisplayFilename(asset.filename),
    );
    await fs.copyFile(filePath, friendlyPath);
    await openWithSystemDefault(friendlyPath);

    return c.json({ ok: true });
  });

  authedStandalone.post("/create-backup", async (c) => {
    const archive = await exportPgliteDataArchive();
    if (!archive) {
      throw new HTTPException(500, { message: "当前无法生成本地数据库快照" });
    }

    const backupsDir = getBackupsDir();
    const timestamp = formatBackupTimestamp();
    const snapshotDir = path.join(backupsDir, `WK_本地备份_${timestamp}`);
    await fs.mkdir(snapshotDir, { recursive: true });

    const dbArchivePath = path.join(snapshotDir, "database.tar.gz");
    const buffer = Buffer.from(await archive.arrayBuffer());
    await fs.writeFile(dbArchivePath, buffer);

    const attachmentsSrc = getAttachmentsDir();
    const attachmentsDest = path.join(snapshotDir, "attachments");
    if (existsSync(attachmentsSrc)) {
      await fs
        .cp(attachmentsSrc, attachmentsDest, { recursive: true })
        .catch(() => {});
    }

    return c.json({
      ok: true,
      backupName: `WK_本地备份_${timestamp}`,
      createdAt: new Date().toISOString(),
      sizeBytes: buffer.byteLength,
    });
  });

  authedStandalone.post("/open-backups-folder", async (c) => {
    const backupsDir = getBackupsDir();
    await openWithSystemDefault(backupsDir);
    return c.json({ ok: true });
  });

  authedStandalone.post("/open-data-folder", async (c) => {
    const dataDir = getStandaloneDataDir();
    await openWithSystemDefault(dataDir);
    return c.json({ ok: true });
  });

  api.route("/standalone", authedStandalone);
}
