import { startWebhookWorker } from "./admin/webhooks/start-webhook-worker";
import "./instrument";
import { pathToFileURL } from "node:url";
import { serve } from "@hono/node-server";
import { createNodeWebSocket } from "@hono/node-ws";
import { OpenAPIHono } from "@hono/zod-openapi";
import * as Sentry from "@sentry/node";
import { sql } from "drizzle-orm";
import { migrate as migrateNodePostgres } from "drizzle-orm/node-postgres/migrator";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import { Hono } from "hono";
import { createBunWebSocket } from "hono/bun";
import { compress } from "hono/compress";
import { cors } from "hono/cors";
import { HTTPException } from "hono/http-exception";
import type { ApiEnvironment, AppEnvironment } from "./api-environment";
import { auth } from "./auth";
import { organizationRoutes } from "./auth-openapi";
import { registerAuthenticatedRoutes } from "./authenticated-routes";
import config from "./config";
import {
  closeDatabase,
  getDatabase,
  initStandaloneDatabase,
  isUsingPglite,
} from "./database";
import { prepareDatabaseStartup } from "./database/prepare-database-startup";
import { waitForDatabase } from "./database/wait-for-database";
import { apiErrorSchema } from "./errors/api-error-schema";
import { httpExceptionResponse } from "./errors/http-exception-response";
import { notFoundResponse } from "./errors/not-found-response";
import { withJsonRateLimit } from "./errors/rate-limit-response";
import { validationHook } from "./errors/validation-error";
import { isPendingLabelDeletionError } from "./label/is-pending-label-deletion-error";
import mcpRoutes, { mcpWellKnownRoutes } from "./mcp";
import { migrateColumns } from "./migrations/column-migration";
import { createRoute, z } from "./openapi";
import {
  loadConfiguredPlugins,
  PluginLoadError,
  startPluginEventBridge,
} from "./plugin-host";
import { initializePlugins } from "./plugins";
import { migrateGitHubIntegration } from "./plugins/github/migration";
import { registerPublicAssetRoutes } from "./public-asset-routes";
import { registerPublicRoutes } from "./public-routes";
import { initializeScheduler, shutdownScheduler } from "./scheduler";
import { serverRequests } from "./server-requests";
import { shutdownServer } from "./shutdown-server";
import { bootstrapStandaloneInstance } from "./standalone/bootstrap";
import { getMigrationsDir, isStandaloneDesktopMode } from "./standalone/paths";
import {
  registerAuthenticatedStandaloneRoutes,
  registerPublicStandaloneRoutes,
} from "./standalone/routes";
import { registerStandaloneStaticWeb } from "./standalone/static-web";
import { apiKeyRejection } from "./utils/api-key-rejection";
import { applyApiKeyHeaders } from "./utils/apply-api-key-headers";
import { authenticatedApiMiddleware } from "./utils/authenticated-api-middleware";
import { clientIpMiddleware } from "./utils/client-ip";
import { runCustomOAuthCallback } from "./utils/custom-oauth-sign-in";
import { forwardAuthRequest } from "./utils/forward-auth-request";
import { migrateApiKeyReferenceId } from "./utils/migrate-apikey-reference-id";
import { migrateNotificationPreferencesSchema } from "./utils/migrate-notification-preferences-schema";
import { migrateSessionColumn } from "./utils/migrate-session-column";
import { migrateWorkspaceUserEmail } from "./utils/migrate-workspace-user-email";
import { normalizeApiServerUrl } from "./utils/openapi-spec";
import { apiKeyResponseHeaders } from "./utils/rate-limit-headers";
import { seedDefaultWorkspaceRoles } from "./utils/seed-default-workspace-roles";
import { readApiKeyCheck, verifyApiKey } from "./utils/verify-api-key";
import { initializeWebSocketAdapter, shutdownWebSocketAdapter } from "./ws";
import { registerWebSocketRoutes } from "./ws/routes";
import { MAX_WEBSOCKET_MESSAGE_BYTES } from "./ws/security";
import { registerDesktopShellRoutes } from "./standalone/desktop-shell-routes";

const isBunRuntime = "Bun" in globalThis;

export function createApp() {
  const app = new Hono<AppEnvironment>();
  app.use("*", clientIpMiddleware());

  app.onError((err) => {
    if (isPendingLabelDeletionError(err)) {
      return httpExceptionResponse(
        new HTTPException(409, {
          message:
            "This label is being deleted; finish its deletion before assigning it again",
        }),
      );
    }
    if (err instanceof HTTPException) {
      if (err.status >= 500) {
        Sentry.captureException(err);
      }
      return httpExceptionResponse(err);
    }

    Sentry.captureException(err);
    return httpExceptionResponse(
      new HTTPException(500, { message: "Internal Server Error" }),
    );
  });

  app.notFound((c) => {
    const path = c.req.path;
    if (path === "/api" || path.startsWith("/api/")) {
      return notFoundResponse();
    }
    return c.text("404 Not Found", 404);
  });

  const bunWs = isBunRuntime ? createBunWebSocket() : null;
  const nodeWs = !isBunRuntime ? createNodeWebSocket({ app }) : null;

  if (nodeWs) {
    nodeWs.wss.options.maxPayload = MAX_WEBSOCKET_MESSAGE_BYTES;
    nodeWs.wss.options.perMessageDeflate = false;
  }

  const upgradeWebSocket = (
    bunWs ? bunWs.upgradeWebSocket : nodeWs!.upgradeWebSocket
  ) as ReturnType<typeof createNodeWebSocket>["upgradeWebSocket"];

  const corsOriginSource = [
    process.env.CORS_ORIGINS,
    process.env.KANEO_CLIENT_URL,
  ].find((value) => value?.trim());
  const corsOrigins = corsOriginSource
    ?.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  const reflectUnconfiguredOrigins = process.env.NODE_ENV !== "production";

  app.use(
    "*",
    cors({
      credentials: true,
      exposeHeaders: [
        "Retry-After",
        "X-RateLimit-Limit",
        "X-RateLimit-Remaining",
        "X-RateLimit-Reset",
      ],
      origin: (origin) => {
        if (isStandaloneDesktopMode() && origin) {
          try {
            const parsed = new URL(origin);
            if (
              parsed.protocol === "tauri:" ||
              parsed.hostname === "127.0.0.1" ||
              parsed.hostname === "localhost" ||
              parsed.hostname === "tauri.localhost"
            ) {
              return origin;
            }
          } catch {
            // Fall through
          }
        }

        if (!corsOrigins) {
          return reflectUnconfiguredOrigins ? origin || "*" : null;
        }

        if (!origin) {
          return null;
        }

        return corsOrigins.includes(origin) ? origin : null;
      },
    }),
  );

  app.use(compress());

  const api = new OpenAPIHono<ApiEnvironment>({ defaultHook: validationHook });

  api.use("*", applyApiKeyHeaders);

  const apiKeyRateLimited = api.openAPIRegistry.registerComponent(
    "responses",
    "ApiKeyRateLimited",
    {
      description:
        "The API key exceeded its rate limit or usage quota. Wait the number of seconds in Retry-After before retrying.",
      headers: {
        "Retry-After": {
          description: "Seconds to wait before retrying.",
          schema: { type: "integer" },
        },
        "X-RateLimit-Limit": {
          description: "Requests the API key may make per window.",
          schema: { type: "integer" },
        },
        "X-RateLimit-Remaining": {
          description: "Requests left in the current window.",
          schema: { type: "integer" },
        },
        "X-RateLimit-Reset": {
          description: "Unix time in seconds when the current window resets.",
          schema: { type: "integer" },
        },
      },
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/ApiError" },
        },
      },
    },
  );

  const { publicProjectApi, invitationPublicApi, tangledWebhookApi } =
    registerPublicRoutes(api);

  registerPublicStandaloneRoutes(api);
  registerDesktopShellRoutes(api);

  api.use("/auth/*", async (c, next) => {
    const apiKeyHeader = c.req.header("x-api-key")?.trim();
    if (!apiKeyHeader) return next();
    const apiKeyResult = await verifyApiKey(apiKeyHeader, { consume: false });
    if (apiKeyResult?.status !== "valid") throw apiKeyRejection(apiKeyResult);
    await next();
    c.set(
      "apiKeyHeaders",
      await apiKeyResponseHeaders(
        await readApiKeyCheck(apiKeyHeader),
        c.res,
        new Date(),
      ),
    );
  });

  api.use("/auth/oauth2/callback/custom", (_c, next) =>
    runCustomOAuthCallback(next),
  );

  api.openapi(
    createRoute({
      method: "get",
      operationId: "getSession",
      path: "/auth/get-session",
      tags: ["Authentication"],
      summary: "Get session",
      description: "Get the current authenticated session.",
      security: [],
      responses: {
        200: {
          description: "Current session details, or null when unauthenticated",
        },
        429: apiKeyRateLimited.ref,
      },
    }),
    forwardAuthRequest,
  );

  registerPublicAssetRoutes(api, apiKeyRateLimited.ref);

  const configApi = api.route("/config", config);

  api.openAPIRegistry.registerComponent("securitySchemes", "bearerAuth", {
    type: "http",
    scheme: "bearer",
    description: "API key or session token (Bearer)",
  });
  api.openAPIRegistry.register("ApiError", apiErrorSchema);
  organizationRoutes(api.openAPIRegistry);

  api.get("/openapi", (c) => {
    const document = api.getOpenAPI31Document({
      openapi: "3.1.0",
      info: {
        title: "WK API",
        version: "1.0.0",
        description: "WK Desktop Local Project Management API",
      },
      servers: [
        {
          url: normalizeApiServerUrl(
            process.env.KANEO_API_URL || "http://127.0.0.1:1337",
          ),
          description: "WK Local API Server",
        },
      ],
      security: [{ bearerAuth: [] }],
    });

    const httpMethods = [
      "get",
      "post",
      "put",
      "delete",
      "patch",
      "options",
      "head",
      "trace",
    ];
    const paths = (document.paths ?? {}) as Record<
      string,
      Record<
        string,
        { responses?: Record<string, unknown>; security?: unknown[] }
      >
    >;
    for (const operations of Object.values(paths)) {
      for (const [method, operation] of Object.entries(operations)) {
        if (!httpMethods.includes(method) || !operation.responses) continue;
        if (
          Array.isArray(operation.security) &&
          operation.security.length === 0
        ) {
          continue;
        }
        operation.responses["401"] ??= {
          description: "Missing or invalid credentials",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/ApiError" },
            },
          },
        };
        operation.responses["429"] ??= apiKeyRateLimited.ref;
      }
    }

    return c.json(document);
  });

  const authDeviceQuerySchema = z.object({
    user_code: z.string().optional(),
    ui: z.enum(["1"]).optional(),
  });

  api.openapi(
    createRoute({
      method: "get",
      operationId: "getDeviceAuthorizationPage",
      path: "/auth/device",
      tags: ["Authentication"],
      summary: "Device authorization page",
      security: [],
      request: { query: authDeviceQuerySchema },
      responses: {
        302: { description: "Redirects to web UI" },
        200: { description: "Device authorization payload" },
        429: apiKeyRateLimited.ref,
      },
    }),
    async (c) => {
      const { user_code: userCode, ui } = c.req.valid("query");
      const secFetchDest = c.req.header("Sec-Fetch-Dest");
      const forceUiRedirect = ui === "1";
      if (forceUiRedirect || secFetchDest === "document") {
        const clientUrl = (
          process.env.KANEO_CLIENT_URL || "http://127.0.0.1:5173"
        ).replace(/\/$/, "");
        const deviceUrl = new URL(`${clientUrl}/device`);
        if (userCode) {
          deviceUrl.searchParams.set("user_code", userCode);
        }
        return c.redirect(deviceUrl.toString(), 302);
      }
      return withJsonRateLimit(await auth.handler(c.req.raw));
    },
  );

  api.on(
    ["POST", "GET", "PUT", "PATCH", "DELETE"],
    "/auth/*",
    forwardAuthRequest,
  );

  api.route("/", mcpRoutes);

  api.use("*", authenticatedApiMiddleware);

  registerAuthenticatedStandaloneRoutes(api);
  const authenticatedRoutes = registerAuthenticatedRoutes(api);

  app.route(
    "/",
    mcpWellKnownRoutes(
      (process.env.KANEO_API_URL || "http://127.0.0.1:1337").replace(
        /\/api\/?$/,
        "",
      ),
    ),
  );

  registerWebSocketRoutes(api, upgradeWebSocket);

  app.route("/api", api);

  registerStandaloneStaticWeb(app);

  return {
    app,
    api,
    injectWebSocket: nodeWs?.injectWebSocket,
    webSocketServer: nodeWs?.wss,
    bunWebsocket: bunWs?.websocket,
    configApi,
    invitationPublicApi,
    publicProjectApi,
    tangledWebhookApi,
    ...authenticatedRoutes,
  };
}

export async function runStartupTasks() {
  await initStandaloneDatabase();
  const migrationsFolder = getMigrationsDir();

  await prepareDatabaseStartup({
    waitForDatabase: async () => {
      await waitForDatabase({
        query: async () => {
          await getDatabase().execute(sql`SELECT 1`);
        },
      });
    },
    runStartupMigrations: async () => {
      await migrateWorkspaceUserEmail();
      await migrateSessionColumn();

      console.log("🔄 Migrating database...");
      if (isUsingPglite()) {
        await migratePglite(
          getDatabase() as unknown as Parameters<typeof migratePglite>[0],
          { migrationsFolder },
        );
      } else {
        await migrateNodePostgres(getDatabase(), { migrationsFolder });
      }
      console.log("✅ Database migrated successfully!");
    },
  });

  await migrateApiKeyReferenceId();
  await migrateNotificationPreferencesSchema();
  await migrateGitHubIntegration();
  await migrateColumns();
  await seedDefaultWorkspaceRoles();
  await bootstrapStandaloneInstance();

  initializePlugins();
  await loadConfiguredPlugins();
  startPluginEventBridge();
  initializeScheduler();
  await initializeWebSocketAdapter();
}

export async function startServer(
  {
    app,
    injectWebSocket,
    webSocketServer,
    bunWebsocket,
  }: Pick<
    ReturnType<typeof createApp>,
    "app" | "injectWebSocket" | "webSocketServer" | "bunWebsocket"
  >,
  port = Number(process.env.PORT) || 1337,
) {
  try {
    await runStartupTasks();
  } catch (error) {
    if (error instanceof PluginLoadError) {
      console.error(error.format());
    } else {
      console.error("❌ WK startup failed!", error);
    }
    await closeDatabase().catch(() => {});
    process.exit(1);
  }

  const hostname = process.env.HOST?.trim() || "127.0.0.1";
  const stopWebhookWorker = startWebhookWorker();
  let shuttingDown = false;

  if (isBunRuntime && bunWebsocket) {
    const bunGlobal = (
      globalThis as unknown as {
        Bun: {
          serve: (opts: Record<string, unknown>) => {
            stop: (closeActive?: boolean) => void;
            upgrade: (req: Request, opts?: unknown) => boolean;
          };
        };
      }
    ).Bun;

    const bunServer = bunGlobal.serve({
      port,
      hostname,
      maxRequestBodySize: 2 * 1024 * 1024 * 1024,
      fetch(req: Request, serverInstance: unknown) {
        return app.fetch(req, serverInstance as Record<string, unknown>);
      },
      websocket: {
        ...bunWebsocket,
        maxPayloadLength: MAX_WEBSOCKET_MESSAGE_BYTES,
        perMessageDeflate: false,
      },
    });

    console.log(`⚡ WK Local Engine running at http://${hostname}:${port}`);

    const gracefulBunShutdown = async () => {
      if (shuttingDown) return;
      shuttingDown = true;
      console.log("🛑 Shutting down WK engine...");
      try {
        shutdownScheduler();
        bunServer.stop(true);
        await stopWebhookWorker().catch(() => {});
        await shutdownWebSocketAdapter().catch(() => {});
        await closeDatabase();
      } finally {
        process.exit(0);
      }
    };

    process.on("SIGTERM", () => void gracefulBunShutdown());
    process.on("SIGINT", () => void gracefulBunShutdown());

    if (process.env.WK_SIDECAR_WATCH_STDIN === "true") {
      process.stdin.resume();
      process.stdin.on("end", () => void gracefulBunShutdown());
      process.stdin.on("close", () => void gracefulBunShutdown());
    }
    return;
  }

  const requests = serverRequests(app.fetch);

  const server = serve(
    {
      fetch: requests.fetch,
      port,
      hostname,
    },
    () => {
      console.log(`⚡ WK Local Engine running at http://${hostname}:${port}`);
    },
  );

  if (webSocketServer && injectWebSocket) {
    requests.trackUpgrades(server, webSocketServer);
    injectWebSocket(server);
  }

  const gracefulShutdown = async () => {
    if (shuttingDown || !requests.stop()) return;
    shuttingDown = true;

    console.log("🛑 Shutting down WK engine...");
    let complete = true;
    if (webSocketServer) {
      complete = await shutdownServer(
        server,
        webSocketServer,
        stopWebhookWorker,
        { drainUpgrades: requests.drainUpgrades },
      ).catch(() => false);
    } else {
      await stopWebhookWorker().catch(() => {});
    }
    await closeDatabase();
    process.exit(complete ? 0 : 1);
  };

  process.on("SIGTERM", () => void gracefulShutdown());
  process.on("SIGINT", () => void gracefulShutdown());

  if (process.env.WK_SIDECAR_WATCH_STDIN === "true") {
    process.stdin.resume();
    process.stdin.on("end", () => void gracefulShutdown());
    process.stdin.on("close", () => void gracefulShutdown());
  }
}

const createdApp = createApp();
const { app } = createdApp;

const isCompiledSidecar = process.env.WK_RUN_SERVER === "true";
const entrypoint = process.argv[1];
const isMainModule =
  isCompiledSidecar ||
  (entrypoint !== undefined &&
    entrypoint !== "" &&
    (() => {
      try {
        return import.meta.url === pathToFileURL(entrypoint).href;
      } catch {
        return false;
      }
    })());

if (isMainModule) {
  void startServer(createdApp);
}

type ClientRoutes = Omit<
  ReturnType<typeof createApp>,
  "app" | "api" | "injectWebSocket" | "webSocketServer" | "bunWebsocket"
>;

export type AppType = ClientRoutes[keyof ClientRoutes];

export default app;

export type { ProjectBroadcastMessage } from "./ws/broadcast-adapter";
