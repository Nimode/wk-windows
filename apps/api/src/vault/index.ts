import {
  apiRouter,
  type BaseVariables,
  createRoute,
  errorResponse,
  jsonResponse,
} from "../openapi";
import { requireUserSession } from "../utils/require-user-session";
import { requireWorkspacePermission } from "../utils/require-workspace-permission";
import { workspaceAccess } from "../utils/workspace-access-middleware";
import { createVaultEntry } from "./controllers/create-vault-entry";
import { createVaultKey } from "./controllers/create-vault-key";
import { deleteVaultEntry } from "./controllers/delete-vault-entry";
import { getVaultEntry } from "./controllers/get-vault-entry";
import { getVaultKey } from "./controllers/get-vault-key";
import { listVaultEntries } from "./controllers/list-vault-entries";
import { updateVaultEntry } from "./controllers/update-vault-entry";
import { updateVaultKey } from "./controllers/update-vault-key";
import {
  vaultDeleteResultSchema,
  vaultEntryListSchema,
  vaultEntrySchema,
  vaultKeyStateSchema,
} from "./response";
import {
  createVaultEntryBody,
  createVaultKeyBody,
  listVaultEntriesQuery,
  updateVaultEntryBody,
  updateVaultKeyBody,
  vaultEntryParam,
} from "./schema";
import { vaultEntryAccess } from "./vault-entry-access";

const tags = ["Vault"];
const ENCRYPTION_NOTE =
  "The server stores only data encrypted on the client; it never receives the master password, the recovery code, the vault key or any plaintext secret. API keys are rejected.";
const sessionRequired = errorResponse(
  "The request used an API key or has no user session",
);
const entryNotFound = errorResponse(
  "No entry with this id was created by the current user",
);
const readWorkspace = requireWorkspacePermission({ workspace: ["read"] });

const getKeyRoute = createRoute({
  method: "get",
  operationId: "getVaultKey",
  path: "/key",
  tags,
  summary: "Get vault key material",
  description: `The current user's encrypted vault key material, used by the client to unlock the vault. ${ENCRYPTION_NOTE}`,
  middleware: [requireUserSession] as const,
  responses: {
    200: jsonResponse(
      "Whether a vault exists and its material",
      vaultKeyStateSchema,
    ),
    403: sessionRequired,
  },
});

const createKeyRoute = createRoute({
  method: "post",
  operationId: "createVaultKey",
  path: "/key",
  tags,
  summary: "Set up the vault",
  description: `Store the client-generated key material once. ${ENCRYPTION_NOTE}`,
  middleware: [requireUserSession] as const,
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: createVaultKeyBody } },
    },
  },
  responses: {
    200: jsonResponse("The stored material", vaultKeyStateSchema),
    400: errorResponse("Invalid request"),
    403: sessionRequired,
    409: errorResponse("The vault is already set up"),
  },
});

const updateKeyRoute = createRoute({
  method: "patch",
  operationId: "updateVaultKey",
  path: "/key",
  tags,
  summary: "Replace re-wrapped vault key material",
  description: `Replace the wrapped vault key after a master password change, a recovery reset or a new recovery code. All given fields change together. Changing the salt or iterations requires both wrapped keys. Entries are not re-encrypted. ${ENCRYPTION_NOTE}`,
  middleware: [requireUserSession] as const,
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: updateVaultKeyBody } },
    },
  },
  responses: {
    200: jsonResponse("The updated material", vaultKeyStateSchema),
    400: errorResponse("Invalid request"),
    403: sessionRequired,
    404: errorResponse("The vault is not set up"),
  },
});

const listEntriesRoute = createRoute({
  method: "get",
  operationId: "listVaultEntries",
  path: "/entries",
  tags,
  summary: "List vault entries",
  description: `The current user's own entries in a workspace, by name, without their encrypted secrets. Other members never see them. ${ENCRYPTION_NOTE}`,
  middleware: [
    requireUserSession,
    workspaceAccess.fromQuery(),
    readWorkspace,
  ] as const,
  request: { query: listVaultEntriesQuery },
  responses: {
    200: jsonResponse("The user's entries", vaultEntryListSchema),
    400: errorResponse("Invalid request"),
    403: sessionRequired,
    404: errorResponse("Workspace not found"),
  },
});

const createEntryRoute = createRoute({
  method: "post",
  operationId: "createVaultEntry",
  path: "/entries",
  tags,
  summary: "Create vault entry",
  description: `Store an entry whose secret was encrypted on the client. ${ENCRYPTION_NOTE}`,
  middleware: [
    requireUserSession,
    workspaceAccess.fromBody(),
    readWorkspace,
  ] as const,
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: createVaultEntryBody } },
    },
  },
  responses: {
    200: jsonResponse("The created entry", vaultEntrySchema),
    400: errorResponse("Invalid request, or the project cannot be used"),
    403: sessionRequired,
    404: errorResponse("Workspace not found"),
  },
});

const getEntryRoute = createRoute({
  method: "get",
  operationId: "getVaultEntry",
  path: "/entries/{id}",
  tags,
  summary: "Get vault entry",
  description: `One of the user's entries including its encrypted secret. ${ENCRYPTION_NOTE}`,
  middleware: [requireUserSession, vaultEntryAccess, readWorkspace] as const,
  request: { params: vaultEntryParam },
  responses: {
    200: jsonResponse("The entry", vaultEntrySchema),
    403: sessionRequired,
    404: entryNotFound,
  },
});

const updateEntryRoute = createRoute({
  method: "patch",
  operationId: "updateVaultEntry",
  path: "/entries/{id}",
  tags,
  summary: "Update vault entry",
  description: `Edit one of the user's entries. Omitted fields are unchanged. ${ENCRYPTION_NOTE}`,
  middleware: [requireUserSession, vaultEntryAccess, readWorkspace] as const,
  request: {
    params: vaultEntryParam,
    body: {
      required: true,
      content: { "application/json": { schema: updateVaultEntryBody } },
    },
  },
  responses: {
    200: jsonResponse("The updated entry", vaultEntrySchema),
    400: errorResponse("Invalid request, or the project cannot be used"),
    403: sessionRequired,
    404: entryNotFound,
  },
});

const deleteEntryRoute = createRoute({
  method: "delete",
  operationId: "deleteVaultEntry",
  path: "/entries/{id}",
  tags,
  summary: "Delete vault entry",
  description: "Permanently delete one of the user's entries.",
  middleware: [requireUserSession, vaultEntryAccess, readWorkspace] as const,
  request: { params: vaultEntryParam },
  responses: {
    200: jsonResponse("The entry was deleted", vaultDeleteResultSchema),
    403: sessionRequired,
    404: entryNotFound,
  },
});

// Not exposed as MCP tools. Entries are filtered by creator and workspace in
// every query; the workspace middleware only adds the membership check.
const vault = apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(getKeyRoute, async (c) =>
    c.json(await getVaultKey(c.get("userId")), 200),
  )
  .openapi(createKeyRoute, async (c) =>
    c.json(await createVaultKey(c.get("userId"), c.req.valid("json")), 200),
  )
  .openapi(updateKeyRoute, async (c) =>
    c.json(await updateVaultKey(c.get("userId"), c.req.valid("json")), 200),
  )
  .openapi(listEntriesRoute, async (c) =>
    c.json(await listVaultEntries(c.get("userId"), c.req.valid("query")), 200),
  )
  .openapi(createEntryRoute, async (c) =>
    c.json(await createVaultEntry(c.get("userId"), c.req.valid("json")), 200),
  )
  .openapi(getEntryRoute, async (c) =>
    c.json(
      await getVaultEntry(
        c.get("userId"),
        c.get("workspaceId"),
        c.req.valid("param").id,
      ),
      200,
    ),
  )
  .openapi(updateEntryRoute, async (c) =>
    c.json(
      await updateVaultEntry(
        c.get("userId"),
        c.get("workspaceId"),
        c.req.valid("param").id,
        c.req.valid("json"),
      ),
      200,
    ),
  )
  .openapi(deleteEntryRoute, async (c) =>
    c.json(
      await deleteVaultEntry(
        c.get("userId"),
        c.get("workspaceId"),
        c.req.valid("param").id,
      ),
      200,
    ),
  );

export default vault;
