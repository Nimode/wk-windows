import {
  apiRouter,
  createRoute,
  errorResponse,
  jsonResponse,
} from "../../openapi";
import { requireUserSession } from "../../utils/require-user-session";
import { addTrustedSender } from "../controllers/add-trusted-sender";
import { getMailSettings } from "../controllers/get-mail-settings";
import { listTrustedSenders } from "../controllers/list-trusted-senders";
import { removeTrustedSender } from "../controllers/remove-trusted-sender";
import { updateMailSettings } from "../controllers/update-mail-settings";
import {
  mailDeleteResultSchema,
  mailSettingsSchema,
  mailTrustedSenderListSchema,
  mailTrustedSenderSchema,
} from "../response";
import {
  addTrustedSenderBody,
  trustedSenderParam,
  updateMailSettingsBody,
} from "../schema";

const tags = ["Mail"];
const sessionRequired = errorResponse("The request used an API key");

const getSettingsRoute = createRoute({
  method: "get",
  operationId: "getMailSettings",
  path: "/settings",
  tags,
  summary: "Get mail preferences",
  description:
    "The current user's mail preferences. Defaults apply until one is changed: remote images blocked, opening mail marks it read on the server.",
  middleware: [requireUserSession] as const,
  responses: {
    200: jsonResponse("The preferences", mailSettingsSchema),
    403: sessionRequired,
  },
});

const updateSettingsRoute = createRoute({
  method: "patch",
  operationId: "updateMailSettings",
  path: "/settings",
  tags,
  summary: "Update mail preferences",
  description:
    "Change the current user's mail preferences. Omitted fields are unchanged.",
  middleware: [requireUserSession] as const,
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: updateMailSettingsBody } },
    },
  },
  responses: {
    200: jsonResponse("The updated preferences", mailSettingsSchema),
    400: errorResponse("Invalid request"),
    403: sessionRequired,
  },
});

const listTrustedSendersRoute = createRoute({
  method: "get",
  operationId: "listMailTrustedSenders",
  path: "/trusted-senders",
  tags,
  summary: "List trusted senders",
  description:
    "Sender addresses whose mail loads remote images automatically for the current user.",
  middleware: [requireUserSession] as const,
  responses: {
    200: jsonResponse("The trusted senders", mailTrustedSenderListSchema),
    403: sessionRequired,
  },
});

const addTrustedSenderRoute = createRoute({
  method: "post",
  operationId: "addMailTrustedSender",
  path: "/trusted-senders",
  tags,
  summary: "Trust a sender",
  description:
    "Load remote images automatically in mail from this address. Adding an address again returns the existing entry.",
  middleware: [requireUserSession] as const,
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: addTrustedSenderBody } },
    },
  },
  responses: {
    200: jsonResponse("The trusted sender", mailTrustedSenderSchema),
    400: errorResponse("Invalid address"),
    403: sessionRequired,
  },
});

const removeTrustedSenderRoute = createRoute({
  method: "delete",
  operationId: "removeMailTrustedSender",
  path: "/trusted-senders/{id}",
  tags,
  summary: "Stop trusting a sender",
  description: "Block remote images from this sender again.",
  middleware: [requireUserSession] as const,
  request: { params: trustedSenderParam },
  responses: {
    200: jsonResponse("The sender was removed", mailDeleteResultSchema),
    403: sessionRequired,
    404: errorResponse(
      "No trusted sender with this id belongs to the current user",
    ),
  },
});

export const mailSettingsRoutes = apiRouter()
  .openapi(getSettingsRoute, async (c) =>
    c.json(await getMailSettings(c.get("userId")), 200),
  )
  .openapi(updateSettingsRoute, async (c) =>
    c.json(await updateMailSettings(c.get("userId"), c.req.valid("json")), 200),
  )
  .openapi(listTrustedSendersRoute, async (c) =>
    c.json(await listTrustedSenders(c.get("userId")), 200),
  )
  .openapi(addTrustedSenderRoute, async (c) =>
    c.json(
      await addTrustedSender(c.get("userId"), c.req.valid("json").address),
      200,
    ),
  )
  .openapi(removeTrustedSenderRoute, async (c) =>
    c.json(
      await removeTrustedSender(c.get("userId"), c.req.valid("param").id),
      200,
    ),
  );
