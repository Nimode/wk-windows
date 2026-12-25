import {
  apiRouter,
  createRoute,
  errorResponse,
  jsonResponse,
} from "../../openapi";
import { requireUserSession } from "../../utils/require-user-session";
import { createMailAccount } from "../controllers/create-account";
import { deleteMailAccount } from "../controllers/delete-account";
import { listMailAccounts } from "../controllers/list-accounts";
import { reorderMailAccounts } from "../controllers/reorder-accounts";
import { syncMailNow } from "../controllers/sync-now";
import { testMailConnection } from "../controllers/test-connection";
import { updateMailAccount } from "../controllers/update-account";
import {
  mailAccountListSchema,
  mailAccountSchema,
  mailConnectionTestSchema,
  mailDeleteResultSchema,
  mailSyncResultSchema,
} from "../response";
import {
  createMailAccountBody,
  mailAccountParam,
  reorderMailAccountsBody,
  syncMailBody,
  testMailConnectionBody,
  updateMailAccountBody,
} from "../schema";

const tags = ["Mail"];
const sessionRequired = errorResponse("The request used an API key");
const accountNotFound = errorResponse(
  "No mail account with this id belongs to the current user",
);

const listAccountsRoute = createRoute({
  method: "get",
  operationId: "listMailAccounts",
  path: "/accounts",
  tags,
  summary: "List mail accounts",
  description:
    "List the current user's IMAP mail accounts in their chosen order, with their last sync status and unread INBOX count. Passwords are never returned. API keys are rejected.",
  middleware: [requireUserSession] as const,
  responses: {
    200: jsonResponse("The user's mail accounts", mailAccountListSchema),
    403: sessionRequired,
  },
});

const createAccountRoute = createRoute({
  method: "post",
  operationId: "createMailAccount",
  path: "/accounts",
  tags,
  summary: "Add mail account",
  description:
    "Add an IMAP account for the current user. The password is stored encrypted. WK syncs its INBOX and Trash; read, star and delete actions in WK are written back to the server.",
  middleware: [requireUserSession] as const,
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: createMailAccountBody } },
    },
  },
  responses: {
    200: jsonResponse("The created account", mailAccountSchema),
    400: errorResponse("Invalid request"),
    403: sessionRequired,
  },
});

const reorderAccountsRoute = createRoute({
  method: "post",
  operationId: "reorderMailAccounts",
  path: "/accounts/reorder",
  tags,
  summary: "Reorder mail accounts",
  description:
    "Set the order the current user's mail accounts are listed in. `ids` must name every one of the user's accounts exactly once; otherwise nothing changes and 400 is returned.",
  middleware: [requireUserSession] as const,
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: reorderMailAccountsBody } },
    },
  },
  responses: {
    200: jsonResponse("The accounts in their new order", mailAccountListSchema),
    400: errorResponse(
      "The ids are not exactly the current user's mail accounts",
    ),
    403: sessionRequired,
  },
});

const updateAccountRoute = createRoute({
  method: "patch",
  operationId: "updateMailAccount",
  path: "/accounts/{id}",
  tags,
  summary: "Update mail account",
  description:
    "Change an account's settings, or pause and resume it. Omitted fields are unchanged and an empty password keeps the stored one. Changing the host, port or username starts the next sync over with the recent-mail window.",
  middleware: [requireUserSession] as const,
  request: {
    params: mailAccountParam,
    body: {
      required: true,
      content: { "application/json": { schema: updateMailAccountBody } },
    },
  },
  responses: {
    200: jsonResponse("The updated account", mailAccountSchema),
    400: errorResponse("Invalid request"),
    403: sessionRequired,
    404: accountNotFound,
  },
});

const deleteAccountRoute = createRoute({
  method: "delete",
  operationId: "deleteMailAccount",
  path: "/accounts/{id}",
  tags,
  summary: "Delete mail account",
  description:
    "Delete an account together with every message WK stored for it. Mail on the server is not touched.",
  middleware: [requireUserSession] as const,
  request: { params: mailAccountParam },
  responses: {
    200: jsonResponse("The account was deleted", mailDeleteResultSchema),
    403: sessionRequired,
    404: accountNotFound,
  },
});

const testConnectionRoute = createRoute({
  method: "post",
  operationId: "testMailConnection",
  path: "/accounts/test-connection",
  tags,
  summary: "Test mail connection",
  description:
    "Connect to the IMAP server, log in and log out again. Failures are reported in the body with a stable error code rather than as an HTTP error. Leave `password` empty and pass `accountId` to test with a saved account's password.",
  middleware: [requireUserSession] as const,
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: testMailConnectionBody } },
    },
  },
  responses: {
    200: jsonResponse("The test result", mailConnectionTestSchema),
    400: errorResponse("Invalid request or missing password"),
    403: sessionRequired,
    404: accountNotFound,
  },
});

const syncRoute = createRoute({
  method: "post",
  operationId: "syncMail",
  path: "/sync",
  tags,
  summary: "Sync mail now",
  description:
    "Fetch new INBOX and Trash mail and refresh the read, star and removal state of known mail now, and wait for it, for every enabled account of the current user or for one account. A sync that is already running is joined. Per-account failures are reported on the returned accounts.",
  middleware: [requireUserSession] as const,
  request: {
    body: {
      required: false,
      content: { "application/json": { schema: syncMailBody } },
    },
  },
  responses: {
    200: jsonResponse("Accounts after the sync", mailSyncResultSchema),
    403: sessionRequired,
    404: accountNotFound,
  },
});

export const mailAccountRoutes = apiRouter()
  .openapi(listAccountsRoute, async (c) =>
    c.json(await listMailAccounts(c.get("userId")), 200),
  )
  .openapi(createAccountRoute, async (c) =>
    c.json(await createMailAccount(c.get("userId"), c.req.valid("json")), 200),
  )
  .openapi(reorderAccountsRoute, async (c) =>
    c.json(
      await reorderMailAccounts(c.get("userId"), c.req.valid("json").ids),
      200,
    ),
  )
  .openapi(testConnectionRoute, async (c) =>
    c.json(await testMailConnection(c.get("userId"), c.req.valid("json")), 200),
  )
  .openapi(updateAccountRoute, async (c) =>
    c.json(
      await updateMailAccount(
        c.get("userId"),
        c.req.valid("param").id,
        c.req.valid("json"),
      ),
      200,
    ),
  )
  .openapi(deleteAccountRoute, async (c) =>
    c.json(
      await deleteMailAccount(c.get("userId"), c.req.valid("param").id),
      200,
    ),
  )
  .openapi(syncRoute, async (c) =>
    c.json(
      await syncMailNow(c.get("userId"), c.req.valid("json")?.accountId),
      200,
    ),
  );
