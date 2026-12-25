import { readFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { config } from "dotenv-mono";
import { drizzle as drizzleNodePg } from "drizzle-orm/node-postgres";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { Pool } from "pg";
import { getPgDataDir, getPgliteAssetsDir } from "../standalone/paths";
import {
  accountTableRelations,
  activityTableRelations,
  apikeyTableRelations,
  assetTableRelations,
  columnTableRelations,
  commentTableRelations,
  customFieldDefinitionTableRelations,
  customFieldValueTableRelations,
  externalLinkTableRelations,
  githubIntegrationTableRelations,
  integrationTableRelations,
  invitationTableRelations,
  labelTableRelations,
  mailAccountTableRelations,
  mailAttachmentTableRelations,
  mailMessageTableRelations,
  notificationTableRelations,
  projectTableRelations,
  sessionTableRelations,
  taskRelationTableRelations,
  taskReminderSentTableRelations,
  taskTableRelations,
  teamMemberTableRelations,
  teamTableRelations,
  timeEntryTableRelations,
  userNotificationPreferenceTableRelations,
  userNotificationWorkspaceProjectTableRelations,
  userNotificationWorkspaceRuleTableRelations,
  userTableRelations,
  verificationTableRelations,
  workflowRuleTableRelations,
  workspaceRoleTableRelations,
  workspaceTableRelations,
  workspaceUserTableRelations,
} from "./relations";
import { resolveDatabaseConfig } from "./resolve-database-url";
import {
  accountTable,
  activityTable,
  adminAuditLogTable,
  apikeyTable,
  assetTable,
  billingEventTable,
  billingReminderSentTable,
  calendarFeedTable,
  columnTable,
  commentTable,
  customFieldDefinitionTable,
  customFieldValueTable,
  dataMigrationTable,
  detachedGithubIssueTable,
  deviceCodeTable,
  externalLinkTable,
  githubImportTable,
  githubIntegrationTable,
  importRunTable,
  instanceRoleTable,
  instanceSettingsTable,
  instanceWebhookDeliveryTable,
  instanceWebhookTable,
  integrationTable,
  invitationTable,
  jobLeaseTable,
  labelDeletionTable,
  labelTable,
  mailAccountTable,
  mailAttachmentTable,
  mailMessageTable,
  mcpOauthStateTable,
  notificationTable,
  pluginStorageTable,
  projectTable,
  sessionTable,
  storageCleanupTable,
  tangledIntegrationStateTable,
  tangledTaskOwnershipTable,
  taskRelationTable,
  taskReminderSentTable,
  taskTable,
  teamMemberTable,
  teamTable,
  timeEntryTable,
  trialGrantTable,
  userAvatarTable,
  userNotificationPreferenceTable,
  userNotificationWorkspaceProjectTable,
  userNotificationWorkspaceRuleTable,
  userTable,
  verificationTable,
  workflowRuleTable,
  workspaceBillingTable,
  workspaceMemberAccessTable,
  workspaceMemberProjectTable,
  workspacePluginTable,
  workspaceRoleTable,
  workspaceTable,
  workspaceUserTable,
} from "./schema";
import {
  startPgliteCheckpoints,
  stopPgliteCheckpoints,
} from "./pglite-checkpoint";

config();

export const schema = {
  dataMigrationTable,
  storageCleanupTable,
  accountTable,
  adminAuditLogTable,
  instanceRoleTable,
  instanceSettingsTable,
  instanceWebhookTable,
  instanceWebhookDeliveryTable,
  assetTable,
  activityTable,
  apikeyTable,
  billingReminderSentTable,
  billingEventTable,
  calendarFeedTable,
  workspaceBillingTable,
  columnTable,
  commentTable,
  detachedGithubIssueTable,
  deviceCodeTable,
  externalLinkTable,
  githubIntegrationTable,
  githubImportTable,
  tangledIntegrationStateTable,
  tangledTaskOwnershipTable,
  importRunTable,
  integrationTable,
  invitationTable,
  jobLeaseTable,
  labelDeletionTable,
  labelTable,
  mailAccountTable,
  mailAttachmentTable,
  mailMessageTable,
  mcpOauthStateTable,
  notificationTable,
  pluginStorageTable,
  projectTable,
  sessionTable,
  taskRelationTable,
  taskReminderSentTable,
  taskTable,
  teamMemberTable,
  teamTable,
  timeEntryTable,
  trialGrantTable,
  userTable,
  userAvatarTable,
  userNotificationPreferenceTable,
  userNotificationWorkspaceProjectTable,
  userNotificationWorkspaceRuleTable,
  verificationTable,
  workflowRuleTable,
  workspacePluginTable,
  workspaceRoleTable,
  workspaceMemberAccessTable,
  workspaceMemberProjectTable,
  workspaceTable,
  workspaceUserTable,
  accountTableRelations,
  assetTableRelations,
  activityTableRelations,
  apikeyTableRelations,
  columnTableRelations,
  commentTableRelations,
  externalLinkTableRelations,
  githubIntegrationTableRelations,
  integrationTableRelations,
  invitationTableRelations,
  labelTableRelations,
  mailAccountTableRelations,
  mailAttachmentTableRelations,
  mailMessageTableRelations,
  notificationTableRelations,
  projectTableRelations,
  sessionTableRelations,
  taskRelationTableRelations,
  taskReminderSentTableRelations,
  taskTableRelations,
  teamMemberTableRelations,
  teamTableRelations,
  timeEntryTableRelations,
  userTableRelations,
  userNotificationPreferenceTableRelations,
  userNotificationWorkspaceProjectTableRelations,
  userNotificationWorkspaceRuleTableRelations,
  verificationTableRelations,
  workflowRuleTableRelations,
  workspaceRoleTableRelations,
  workspaceTableRelations,
  workspaceUserTableRelations,
  customFieldDefinitionTable,
  customFieldValueTable,
  customFieldDefinitionTableRelations,
  customFieldValueTableRelations,
};

type DatabaseInstance = ReturnType<typeof drizzleNodePg<typeof schema>>;

let pool: Pool | undefined;
let pgliteClient: PGlite | undefined;
let pgliteInitPromise: Promise<PGlite> | undefined;
let dbInstance: DatabaseInstance | undefined;

/**
 * Ensures raw SQL `execute()` calls under PGlite always expose `.rowCount`
 * matching `node-postgres` semantics (`affectedRows` on DML, `rows.length` on SELECT/RETURNING).
 */
function normalizeExecuteResult<T>(result: T): T {
  if (result && typeof result === "object") {
    const obj = result as Record<string, unknown>;
    if (typeof obj.rowCount !== "number") {
      const affected =
        typeof obj.affectedRows === "number" ? obj.affectedRows : undefined;
      const rowsLength = Array.isArray(obj.rows) ? obj.rows.length : 0;
      obj.rowCount =
        affected !== undefined ? Math.max(affected, rowsLength) : rowsLength;
    }
  }
  return result;
}

function wrapQueryExecutor<T extends object>(executor: T): T {
  return new Proxy(executor, {
    get(target, property, receiver) {
      const value = Reflect.get(target, property, receiver);
      if (property === "execute" && typeof value === "function") {
        return async (...args: unknown[]) => {
          const res = await value.apply(target, args);
          return normalizeExecuteResult(res);
        };
      }
      if (property === "transaction" && typeof value === "function") {
        return async (
          callback: (tx: unknown) => Promise<unknown>,
          ...rest: unknown[]
        ) => {
          return value.call(
            target,
            async (tx: object) => callback(wrapQueryExecutor(tx)),
            ...rest,
          );
        };
      }
      if (typeof value === "function") {
        return value.bind(target);
      }
      return value;
    },
  });
}

async function createEmbeddedPglite(): Promise<PGlite> {
  const dataDir = getPgDataDir();
  const assetsDir = getPgliteAssetsDir();

  if (assetsDir) {
    const wasmBuffer = readFileSync(path.join(assetsDir, "pglite.wasm"));
    const initdbBuffer = readFileSync(path.join(assetsDir, "initdb.wasm"));
    const dataBuffer = readFileSync(path.join(assetsDir, "pglite.data"));
    const pgliteWasmModule = await WebAssembly.compile(wasmBuffer);
    const initdbWasmModule = await WebAssembly.compile(initdbBuffer);
    const fsBundle = new Blob([dataBuffer]);

    const options: Record<string, unknown> = {
      pgliteWasmModule,
      initdbWasmModule,
      fsBundle,
      relaxedDurability: false,
    };

    return await PGlite.create(dataDir, options);
  }

  return await PGlite.create(dataDir, { relaxedDurability: false });
}

export async function initStandaloneDatabase(): Promise<DatabaseInstance> {
  const dbConfig = resolveDatabaseConfig();
  if (dbConfig.driver === "postgres") {
    return getDatabase();
  }

  if (!pgliteClient) {
    pgliteInitPromise ??= createEmbeddedPglite();
    pgliteClient = await pgliteInitPromise;
    startPgliteCheckpoints(() => pgliteClient);
  }

  if (!dbInstance) {
    const rawPgliteDb = drizzlePglite(pgliteClient, { schema });
    dbInstance = wrapQueryExecutor(
      rawPgliteDb as unknown as DatabaseInstance,
    );
  }

  return dbInstance;
}

export function isUsingPglite(): boolean {
  return resolveDatabaseConfig().driver === "pglite";
}

export function getPgliteClient(): PGlite | undefined {
  return pgliteClient;
}

export async function exportPgliteDataArchive(): Promise<File | Blob | null> {
  if (!pgliteClient) return null;
  await pgliteClient.exec("CHECKPOINT;");
  return await pgliteClient.dumpDataDir("gzip");
}

export async function closeDatabase(): Promise<void> {
  stopPgliteCheckpoints();
  if (pgliteClient) {
    const client = pgliteClient;
    pgliteClient = undefined;
    pgliteInitPromise = undefined;
    dbInstance = undefined;
    try {
      await client.exec("CHECKPOINT;");
    } catch {
      // Ignore checkpoint error during teardown
    }
    try {
      await client.close();
    } catch (error) {
      console.warn("Failed to close PGlite cleanly:", error);
    }
  }

  if (pool) {
    const currentPool = pool;
    pool = undefined;
    dbInstance = undefined;
    try {
      await currentPool.end();
    } catch {
      // Ignore pool teardown error
    }
  }
}

const pglitePoolShim = {
  options: { max: 4 },
} as unknown as Pool;

export function getDatabasePool(): Pool {
  const dbConfig = resolveDatabaseConfig();
  if (dbConfig.driver === "pglite") {
    return pglitePoolShim;
  }

  if (!pool) {
    pool = new Pool({
      connectionString: dbConfig.connectionString,
      connectionTimeoutMillis: 5_000,
      idleTimeoutMillis: 30_000,
      max: dbConfig.poolMax,
    });
  }

  return pool;
}

export function getDatabase(): DatabaseInstance {
  if (!dbInstance) {
    const dbConfig = resolveDatabaseConfig();
    if (dbConfig.driver === "pglite") {
      if (!pgliteClient) {
        throw new Error(
          "Embedded PGlite database has not been initialized yet. Call await initStandaloneDatabase() during startup.",
        );
      }
      const rawPgliteDb = drizzlePglite(pgliteClient, { schema });
      dbInstance = wrapQueryExecutor(
        rawPgliteDb as unknown as DatabaseInstance,
      );
    } else {
      dbInstance = drizzleNodePg(getDatabasePool(), {
        schema,
      });
    }
  }

  return dbInstance;
}

const db = new Proxy({} as DatabaseInstance, {
  get(_target, property, receiver) {
    const instance = getDatabase();
    const value = Reflect.get(instance, property, receiver);

    if (typeof value === "function") {
      return value.bind(instance);
    }

    return value;
  },
});

export default db;
