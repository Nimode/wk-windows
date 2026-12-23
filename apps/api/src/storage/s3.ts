import { createHmac, timingSafeEqual } from "node:crypto";
import { createReadStream, createWriteStream, existsSync } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import {
  CopyObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  type HeadObjectCommandOutput,
  PutObjectCommand,
  S3Client,
  type S3ClientConfig,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { createId } from "@paralleldrive/cuid2";
import { config } from "dotenv-mono";
import {
  getAttachmentsDir,
  isStandaloneDesktopMode,
} from "../standalone/paths";
import { resolveAuthSecret } from "../utils/auth-secret";
import { resolveFileSecret } from "../utils/file-secret";
import { normalizeApiServerUrl } from "../utils/openapi-spec";
import { describeStorageError } from "./describe-storage-error";
import {
  headUploadedObject,
  isMissingObjectError,
} from "./head-uploaded-object";

config();

const DEFAULT_S3_MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const DEFAULT_LOCAL_MAX_UPLOAD_BYTES = 2 * 1024 * 1024 * 1024; // 2 GB for local desktop files
const DEFAULT_PRESIGN_TTL_SECONDS = 900;

const allowedImageMimeTypes = new Set([
  "image/apng",
  "image/avif",
  "image/gif",
  "image/heic",
  "image/heif",
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

export function isImageContentType(contentType: string) {
  return allowedImageMimeTypes.has(contentType.toLowerCase());
}

type UploadSurface = "description" | "comment";

type StorageConfig = {
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  publicBaseUrl?: string;
  keyPrefix: string;
  forcePathStyle: boolean;
  maxImageUploadBytes: number;
  presignTtlSeconds: number;
};

type TaskImageUploadContext = {
  workspaceId: string;
  projectId: string;
  taskId: string;
  surface: UploadSurface;
  filename: string;
  contentType: string;
};

type TaskImageUploadUrl = {
  key: string;
  uploadUrl: string;
  headers: Record<string, string>;
};

type ProjectBackgroundUploadContext = {
  workspaceId: string;
  projectId: string;
  contentType: string;
  size: number;
};

type ProjectBackgroundUploadUrl = {
  key: string;
  uploadUrl: string;
  version: string;
  headers: Record<string, string>;
};

type AssetObject = {
  body: unknown;
  contentType: string | undefined;
  contentLength: number | undefined;
  etag: string | undefined;
  lastModified: Date | undefined;
};

type LocalObjectMetadata = {
  contentType: string;
  size: number;
  etag: string;
  updatedAt: string;
};

export type SignedLocalUploadPayload = {
  key: string;
  contentType: string;
  size: number;
  exp: number;
};

let clientCache:
  | {
      cacheKey: string;
      client: S3Client;
    }
  | undefined;

function env(name: string) {
  return process.env[name]?.trim() || "";
}

export function isUsingS3Storage(): boolean {
  return Boolean(env("S3_ENDPOINT") && env("S3_BUCKET"));
}

export function isUsingLocalDiskStorage(): boolean {
  return !isUsingS3Storage() && isStandaloneDesktopMode();
}

export function parseBoolean(value: string | undefined, fallback: boolean) {
  if (value === undefined || value.trim() === "") return fallback;
  return value.trim().toLowerCase() === "true";
}

export function parsePositiveInt(value: string | undefined, fallback: number) {
  const parsed = Number.parseInt(value?.trim() || "", 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return parsed;
}

export function resolveS3Credentials(
  accessKeyId: string,
  secretAccessKey: string,
): { accessKeyId: string; secretAccessKey: string } | undefined {
  const hasAccessKeyId = Boolean(accessKeyId);
  const hasSecretAccessKey = Boolean(secretAccessKey);

  if (hasAccessKeyId !== hasSecretAccessKey) {
    throw new Error(
      "Incomplete S3 credentials. Set both S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY, or neither to use the default AWS credential provider chain.",
    );
  }

  if (hasAccessKeyId && hasSecretAccessKey) {
    return { accessKeyId, secretAccessKey };
  }

  return undefined;
}

function storageSecret(name: string) {
  try {
    return resolveFileSecret(name)?.trim() || "";
  } catch {
    throw new Error(`S3 uploads are not configured. ${name}_FILE is invalid.`);
  }
}

function getStorageConfig(): StorageConfig {
  const endpoint = env("S3_ENDPOINT");
  const bucket = env("S3_BUCKET");
  if (!endpoint || !bucket) {
    throw new Error(
      "S3 uploads are not configured. Set S3_ENDPOINT and S3_BUCKET.",
    );
  }

  const accessKeyId = storageSecret("S3_ACCESS_KEY_ID");
  const secretAccessKey = storageSecret("S3_SECRET_ACCESS_KEY");
  resolveS3Credentials(accessKeyId, secretAccessKey);

  return {
    endpoint,
    region: env("S3_REGION") || "us-east-1",
    bucket,
    accessKeyId,
    secretAccessKey,
    publicBaseUrl: env("S3_PUBLIC_BASE_URL") || undefined,
    keyPrefix: env("S3_KEY_PREFIX"),
    forcePathStyle: parseBoolean(process.env.S3_FORCE_PATH_STYLE, true),
    maxImageUploadBytes: parsePositiveInt(
      process.env.S3_MAX_IMAGE_UPLOAD_BYTES,
      DEFAULT_S3_MAX_UPLOAD_BYTES,
    ),
    presignTtlSeconds: parsePositiveInt(
      process.env.S3_PRESIGN_TTL_SECONDS,
      DEFAULT_PRESIGN_TTL_SECONDS,
    ),
  };
}

export function getMaxUploadBytes(): number {
  if (isUsingLocalDiskStorage()) {
    return parsePositiveInt(
      process.env.WK_MAX_UPLOAD_BYTES || process.env.S3_MAX_IMAGE_UPLOAD_BYTES,
      DEFAULT_LOCAL_MAX_UPLOAD_BYTES,
    );
  }
  return parsePositiveInt(
    process.env.S3_MAX_IMAGE_UPLOAD_BYTES,
    DEFAULT_S3_MAX_UPLOAD_BYTES,
  );
}

function getKeyPrefix(): string {
  return env("S3_KEY_PREFIX");
}

function getClient(config: StorageConfig) {
  const cacheKey = JSON.stringify({
    endpoint: config.endpoint,
    region: config.region,
    accessKeyId: config.accessKeyId,
    bucket: config.bucket,
    forcePathStyle: config.forcePathStyle,
  });

  if (clientCache?.cacheKey === cacheKey) {
    return clientCache.client;
  }

  const clientConfig: S3ClientConfig = {
    endpoint: config.endpoint,
    region: config.region,
    forcePathStyle: config.forcePathStyle,
    requestChecksumCalculation: "WHEN_REQUIRED",
  };

  const credentials = resolveS3Credentials(
    config.accessKeyId,
    config.secretAccessKey,
  );

  if (credentials) {
    clientConfig.credentials = credentials;
  }

  const client = new S3Client(clientConfig);
  clientCache = { cacheKey, client };
  return client;
}

export function resolveLocalObjectPaths(key: string): {
  filePath: string;
  metaPath: string;
} {
  const normalizedKey = key.trim().replace(/^\/+/, "");
  if (!normalizedKey) {
    throw new Error("Invalid empty storage key.");
  }

  const segments = normalizedKey.split("/");
  for (const segment of segments) {
    if (
      !segment ||
      segment === "." ||
      segment === ".." ||
      segment.includes("\\") ||
      segment.includes(":") ||
      segment.includes("\0")
    ) {
      throw new Error("Invalid storage key segment.");
    }
  }

  const rootDir = path.resolve(getAttachmentsDir());
  const filePath = path.resolve(rootDir, ...segments);
  const rootWithSep = rootDir.endsWith(path.sep)
    ? rootDir
    : `${rootDir}${path.sep}`;

  if (!filePath.startsWith(rootWithSep)) {
    throw new Error("Storage key escapes attachments directory.");
  }

  return {
    filePath,
    metaPath: `${filePath}.meta.json`,
  };
}

export function createSignedLocalUploadToken(
  payload: SignedLocalUploadPayload,
): string {
  const encodedPayload = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url",
  );
  const sig = createHmac("sha256", resolveAuthSecret())
    .update(encodedPayload)
    .digest("base64url");
  return `${encodedPayload}.${sig}`;
}

export function verifySignedLocalUploadToken(
  token: string,
): SignedLocalUploadPayload | null {
  const dotIndex = token.indexOf(".");
  if (dotIndex <= 0 || dotIndex === token.length - 1) return null;

  const encodedPayload = token.slice(0, dotIndex);
  const providedSig = token.slice(dotIndex + 1);
  const expectedSig = createHmac("sha256", resolveAuthSecret())
    .update(encodedPayload)
    .digest("base64url");

  const providedBuf = Buffer.from(providedSig);
  const expectedBuf = Buffer.from(expectedSig);
  if (
    providedBuf.length !== expectedBuf.length ||
    !timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, "base64url").toString("utf8"),
    ) as SignedLocalUploadPayload;
    if (
      !parsed ||
      typeof parsed.key !== "string" ||
      typeof parsed.contentType !== "string" ||
      !Number.isSafeInteger(parsed.size) ||
      parsed.size <= 0 ||
      typeof parsed.exp !== "number" ||
      Date.now() > parsed.exp
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function writeLocalUploadedBody(
  payload: SignedLocalUploadPayload,
  bodyStream: ReadableStream<Uint8Array> | null,
): Promise<{ etag: string; size: number }> {
  if (!bodyStream) {
    throw new InvalidUploadedAssetError("Upload request body is empty.");
  }

  const maxBytes = getMaxUploadBytes();
  if (payload.size > maxBytes) {
    throw new InvalidUploadedAssetError(
      "Upload exceeds the maximum allowed size.",
    );
  }

  const { filePath, metaPath } = resolveLocalObjectPaths(payload.key);
  await fs.mkdir(path.dirname(filePath), { recursive: true });

  const tempPath = `${filePath}.uploading-${createId()}`;
  const outStream = createWriteStream(tempPath);
  let writtenBytes = 0;

  try {
    const nodeReadable = Readable.fromWeb(
      bodyStream as unknown as import("node:stream/web").ReadableStream,
    );
    nodeReadable.on("data", (chunk: Buffer) => {
      writtenBytes += chunk.byteLength;
      if (writtenBytes > payload.size || writtenBytes > maxBytes) {
        nodeReadable.destroy(
          new InvalidUploadedAssetError("Uploaded size exceeds declared size."),
        );
      }
    });

    await pipeline(nodeReadable, outStream);

    if (writtenBytes !== payload.size) {
      throw new InvalidUploadedAssetError(
        "Uploaded byte length does not match declared size.",
      );
    }

    const etag = `"${createId()}"`;
    const meta: LocalObjectMetadata = {
      contentType: payload.contentType,
      size: writtenBytes,
      etag,
      updatedAt: new Date().toISOString(),
    };

    await fs.rename(tempPath, filePath);
    await fs.writeFile(metaPath, JSON.stringify(meta), "utf8");

    return { etag, size: writtenBytes };
  } catch (error) {
    await fs.rm(tempPath, { force: true }).catch(() => {});
    throw error;
  }
}

function buildLocalUploadUrl(payload: {
  key: string;
  contentType: string;
  size: number;
}): string {
  const token = createSignedLocalUploadToken({
    ...payload,
    exp: Date.now() + DEFAULT_PRESIGN_TTL_SECONDS * 1000,
  });

  const configuredApiUrl = process.env.KANEO_API_URL?.trim();
  if (configuredApiUrl) {
    const apiBase = normalizeApiServerUrl(configuredApiUrl);
    return `${apiBase}/standalone/upload/${token}`;
  }

  return `/api/standalone/upload/${token}`;
}

export function sanitizePathSegment(value: string) {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, "-")
      .replace(/-{2,}/g, "-")
      .replace(/^-+|-+$/g, "") || "file"
  );
}

export function getFileExtension(filename: string) {
  const normalized = filename.trim();
  const extension = normalized.includes(".")
    ? normalized.split(".").pop() || ""
    : "";

  return sanitizePathSegment(extension).slice(0, 12);
}

export function buildObjectKeyPrefix(
  context: Omit<TaskImageUploadContext, "filename" | "contentType">,
) {
  const surfaceFolder =
    context.surface === "comment" ? "comments" : "descriptions";

  return [
    "workspace",
    sanitizePathSegment(context.workspaceId),
    "project",
    sanitizePathSegment(context.projectId),
    "task",
    sanitizePathSegment(context.taskId),
    surfaceFolder,
  ].join("/");
}

export function buildObjectKey(context: TaskImageUploadContext) {
  const extension = getFileExtension(context.filename);
  const objectKeyPrefix = buildObjectKeyPrefix(context);
  const timestamp = Date.now();
  const randomId = createId();

  const baseName = sanitizePathSegment(
    context.filename.replace(/\.[^/.]+$/, "") || "file",
  ).slice(0, 64);

  const fileName = extension
    ? `${baseName}-${timestamp}-${randomId}.${extension}`
    : `${baseName}-${timestamp}-${randomId}`;

  return `${objectKeyPrefix}/${fileName}`;
}

export function buildProjectBackgroundObjectKey(
  context: Pick<ProjectBackgroundUploadContext, "workspaceId" | "projectId">,
) {
  const objectKeyPrefix = buildProjectBackgroundObjectKeyPrefix(context);
  const version = createId();

  const fileName = `background-${version}`;

  return {
    rawKey: `${objectKeyPrefix}/${fileName}`,
    version,
  };
}

export function buildProjectBackgroundObjectKeyPrefix(
  context: Pick<ProjectBackgroundUploadContext, "workspaceId" | "projectId">,
) {
  return [
    "workspace",
    sanitizePathSegment(context.workspaceId),
    "project",
    sanitizePathSegment(context.projectId),
    "backgrounds",
  ].join("/");
}

export function applyKeyPrefix(prefix: string, key: string) {
  if (!prefix) return key;
  const trimmed = prefix.replace(/\/+$/, "");
  return `${trimmed}/${key}`;
}

export function validateTaskAssetUploadInput(
  contentType: string,
  size: number,
) {
  const maxImageUploadBytes = getMaxUploadBytes();

  if (!contentType.trim()) {
    throw new Error("A valid content type is required.");
  }

  if (!Number.isSafeInteger(size) || size <= 0) {
    throw new Error("Upload size must be a positive safe integer.");
  }

  if (size > maxImageUploadBytes) {
    throw new Error(
      `Upload exceeds the maximum upload size of ${Math.floor(maxImageUploadBytes / (1024 * 1024))}MB.`,
    );
  }
}

export function validateProjectBackgroundUploadInput(
  contentType: string,
  size: number,
) {
  const maxImageUploadBytes = getMaxUploadBytes();

  if (!contentType.trim()) {
    throw new Error("A valid content type is required.");
  }

  if (!isImageContentType(contentType)) {
    throw new Error(
      `Unsupported content type "${contentType}". Upload a supported image.`,
    );
  }

  if (size <= 0) {
    throw new Error("Upload size must be greater than zero.");
  }

  if (size > maxImageUploadBytes) {
    throw new Error(
      `Upload exceeds the maximum upload size of ${Math.floor(maxImageUploadBytes / (1024 * 1024))}MB.`,
    );
  }
}

export async function createTaskImageUploadUrl(
  context: TaskImageUploadContext & { size: number },
): Promise<TaskImageUploadUrl> {
  validateTaskAssetUploadInput(context.contentType, context.size);

  if (isUsingLocalDiskStorage()) {
    const rawKey = buildObjectKey(context);
    const key = applyKeyPrefix(getKeyPrefix(), rawKey);
    const uploadUrl = buildLocalUploadUrl({
      key,
      contentType: context.contentType,
      size: context.size,
    });
    return {
      key,
      uploadUrl,
      headers: {
        "Content-Type": context.contentType,
      },
    };
  }

  const config = getStorageConfig();
  const client = getClient(config);
  const rawKey = buildObjectKey(context);
  const key = applyKeyPrefix(config.keyPrefix, rawKey);

  const command = new PutObjectCommand({
    Bucket: config.bucket,
    Key: key,
    ContentType: context.contentType,
    ContentLength: context.size,
  });

  const uploadUrl = await getSignedUrl(client, command, {
    expiresIn: config.presignTtlSeconds,
    signableHeaders: new Set(["content-length", "content-type"]),
  });

  return {
    key,
    uploadUrl,
    headers: {
      "Content-Type": context.contentType,
    },
  };
}

export async function createProjectBackgroundUploadUrl(
  context: ProjectBackgroundUploadContext,
): Promise<ProjectBackgroundUploadUrl> {
  validateProjectBackgroundUploadInput(context.contentType, context.size);

  if (isUsingLocalDiskStorage()) {
    const { rawKey, version } = buildProjectBackgroundObjectKey(context);
    const key = applyKeyPrefix(getKeyPrefix(), rawKey);
    const uploadUrl = buildLocalUploadUrl({
      key,
      contentType: context.contentType,
      size: context.size,
    });
    return {
      key,
      uploadUrl,
      version,
      headers: {
        "Content-Type": context.contentType,
      },
    };
  }

  const config = getStorageConfig();
  const client = getClient(config);
  const { rawKey, version } = buildProjectBackgroundObjectKey(context);
  const key = applyKeyPrefix(config.keyPrefix, rawKey);

  const command = new PutObjectCommand({
    Bucket: config.bucket,
    Key: key,
    ContentType: context.contentType,
    ContentLength: context.size,
  });

  const uploadUrl = await getSignedUrl(client, command, {
    expiresIn: config.presignTtlSeconds,
    signableHeaders: new Set(["content-length", "content-type"]),
  });

  return {
    key,
    uploadUrl,
    version,
    headers: {
      "Content-Type": context.contentType,
    },
  };
}

export class InvalidUploadedAssetError extends Error {}

export async function verifyTaskAssetUpload(
  key: string,
  expected: { size: number; contentType: string },
) {
  if (isUsingLocalDiskStorage()) {
    const { filePath, metaPath } = resolveLocalObjectPaths(key);
    if (!existsSync(filePath)) {
      throw new InvalidUploadedAssetError("Uploaded object was not found.");
    }

    const stat = await fs.stat(filePath);
    const maxBytes = getMaxUploadBytes();
    if (stat.size > maxBytes) {
      await fs.rm(filePath, { force: true }).catch(() => {});
      await fs.rm(metaPath, { force: true }).catch(() => {});
      throw new InvalidUploadedAssetError(
        "Uploaded object exceeds the maximum upload size.",
      );
    }

    let contentType = expected.contentType;
    if (existsSync(metaPath)) {
      try {
        const meta = JSON.parse(
          await fs.readFile(metaPath, "utf8"),
        ) as Partial<LocalObjectMetadata>;
        if (meta.contentType) {
          contentType = meta.contentType;
        }
      } catch {
        // Fallback to expected contentType
      }
    }

    if (
      !Number.isSafeInteger(stat.size) ||
      !stat.size ||
      stat.size !== expected.size ||
      contentType.toLowerCase() !== expected.contentType.toLowerCase()
    ) {
      throw new InvalidUploadedAssetError(
        "Uploaded object does not match the declared size and content type.",
      );
    }

    return { size: stat.size, contentType };
  }

  const config = getStorageConfig();
  const client = getClient(config);
  const abortSignal = AbortSignal.timeout(10_000);
  let object: HeadObjectCommandOutput;
  try {
    object = await headUploadedObject(client, config.bucket, key, abortSignal);
  } catch (error) {
    if (isMissingObjectError(error)) {
      throw new InvalidUploadedAssetError("Uploaded object was not found.");
    }
    console.error(
      "Unable to verify uploaded object:",
      describeStorageError(error),
    );
    throw new Error("Unable to verify uploaded object.");
  }

  const size = object.ContentLength;
  if (typeof size === "number" && size > config.maxImageUploadBytes) {
    try {
      await client.send(
        new DeleteObjectCommand({ Bucket: config.bucket, Key: key }),
        { abortSignal },
      );
    } catch (error) {
      console.error(
        "Unable to remove oversized uploaded object:",
        describeStorageError(error),
      );
      throw new Error("Unable to remove oversized uploaded object.");
    }
    throw new InvalidUploadedAssetError(
      "Uploaded object exceeds the maximum upload size.",
    );
  }
  if (
    !Number.isSafeInteger(size) ||
    !size ||
    size !== expected.size ||
    !object.ContentType ||
    object.ContentType.toLowerCase() !== expected.contentType.toLowerCase()
  ) {
    throw new InvalidUploadedAssetError(
      "Uploaded object does not match the declared size and content type.",
    );
  }
  return { size, contentType: object.ContentType };
}

export function assertStorageConfigured() {
  if (isUsingLocalDiskStorage()) {
    getAttachmentsDir();
    return { mode: "local" as const };
  }
  return getStorageConfig();
}

export function isStorageConfigured() {
  if (isUsingLocalDiskStorage()) {
    return true;
  }
  try {
    getStorageConfig();
    return true;
  } catch {
    return false;
  }
}

export async function headStorageBucket(abortSignal: AbortSignal) {
  if (isUsingLocalDiskStorage()) {
    await fs.access(getAttachmentsDir());
    return;
  }
  const config = getStorageConfig();
  await getClient(config).send(
    new HeadBucketCommand({ Bucket: config.bucket }),
    {
      abortSignal,
    },
  );
}

export function assertTaskImageKeyMatchesContext(
  key: string,
  context: Omit<TaskImageUploadContext, "filename" | "contentType">,
) {
  const prefix = isUsingLocalDiskStorage()
    ? getKeyPrefix()
    : getStorageConfig().keyPrefix;
  const objectPrefix = buildObjectKeyPrefix(context);
  const fullPrefix = `${applyKeyPrefix(prefix, objectPrefix)}/`;

  if (!key.startsWith(fullPrefix)) {
    return false;
  }

  const suffix = key.slice(fullPrefix.length);
  return /^[A-Za-z0-9._-]+$/.test(suffix) && !suffix.startsWith(".");
}

export function assertProjectBackgroundKeyMatchesContext(
  key: string,
  context: Pick<ProjectBackgroundUploadContext, "workspaceId" | "projectId"> & {
    version: string;
  },
) {
  const prefix = isUsingLocalDiskStorage()
    ? getKeyPrefix()
    : getStorageConfig().keyPrefix;
  const objectPrefix = buildProjectBackgroundObjectKeyPrefix(context);
  const fullPrefix = `${applyKeyPrefix(prefix, objectPrefix)}/`;

  if (!key.startsWith(fullPrefix)) {
    return false;
  }

  if (!/^[A-Za-z0-9_-]+$/.test(context.version)) {
    return false;
  }
  const suffix = key.slice(fullPrefix.length);
  return suffix === `background-${context.version}`;
}

export async function getPrivateObject(key: string): Promise<AssetObject> {
  if (isUsingLocalDiskStorage()) {
    const { filePath, metaPath } = resolveLocalObjectPaths(key);
    const stat = await fs.stat(filePath);
    let contentType: string | undefined;
    let etag = `"${stat.size}-${Math.trunc(stat.mtimeMs)}"`;

    if (existsSync(metaPath)) {
      try {
        const meta = JSON.parse(
          await fs.readFile(metaPath, "utf8"),
        ) as Partial<LocalObjectMetadata>;
        contentType = meta.contentType;
        if (meta.etag) etag = meta.etag;
      } catch {
        // Ignore broken sidecar metadata
      }
    }

    const stream = Readable.toWeb(createReadStream(filePath));
    return {
      body: stream,
      contentType,
      contentLength: stat.size,
      etag,
      lastModified: stat.mtime,
    };
  }

  const config = getStorageConfig();
  const client = getClient(config);
  const response = await client.send(
    new GetObjectCommand({
      Bucket: config.bucket,
      Key: key,
    }),
  );

  if (!response.Body) {
    throw new Error("Storage object body is missing.");
  }

  const body =
    "transformToWebStream" in response.Body
      ? response.Body.transformToWebStream()
      : Readable.toWeb(response.Body as Readable);

  return {
    body,
    contentType: response.ContentType,
    contentLength: response.ContentLength,
    etag: response.ETag,
    lastModified: response.LastModified,
  };
}

export async function copyTaskAssetObject({
  sourceKey,
  destination,
}: {
  sourceKey: string;
  destination: TaskImageUploadContext;
}): Promise<string> {
  if (isUsingLocalDiskStorage()) {
    const key = applyKeyPrefix(getKeyPrefix(), buildObjectKey(destination));
    const sourcePaths = resolveLocalObjectPaths(sourceKey);
    const destPaths = resolveLocalObjectPaths(key);

    await fs.mkdir(path.dirname(destPaths.filePath), { recursive: true });
    await fs.copyFile(sourcePaths.filePath, destPaths.filePath);
    if (existsSync(sourcePaths.metaPath)) {
      await fs
        .copyFile(sourcePaths.metaPath, destPaths.metaPath)
        .catch(() => {});
    }
    return key;
  }

  const config = getStorageConfig();
  const client = getClient(config);
  const key = applyKeyPrefix(config.keyPrefix, buildObjectKey(destination));

  await client.send(
    new CopyObjectCommand({
      Bucket: config.bucket,
      CopySource: [config.bucket, ...sourceKey.split("/")]
        .map(encodeURIComponent)
        .join("/"),
      Key: key,
    }),
  );

  return key;
}

export async function deleteS3Object(key: string): Promise<void> {
  if (isUsingLocalDiskStorage()) {
    const { filePath, metaPath } = resolveLocalObjectPaths(key);
    await fs.rm(filePath, { force: true }).catch(() => {});
    await fs.rm(metaPath, { force: true }).catch(() => {});
    return;
  }

  const config = getStorageConfig();
  const client = getClient(config);
  await client.send(
    new DeleteObjectCommand({
      Bucket: config.bucket,
      Key: key,
    }),
  );
}
