import {
  apiRouter,
  createRoute,
  errorResponse,
  jsonResponse,
} from "../../openapi";
import { requireUserSession } from "../../utils/require-user-session";
import { getMailMessage } from "../controllers/get-message";
import { getMailUnreadCount } from "../controllers/get-unread-count";
import { listMailMessages } from "../controllers/list-messages";
import { openMailAttachment } from "../controllers/open-attachment";
import { setMailMessageRead } from "../controllers/set-message-read";
import {
  mailMessagePageSchema,
  mailMessageSchema,
  mailMessageSummarySchema,
  mailOpenAttachmentSchema,
  mailUnreadCountSchema,
} from "../response";
import {
  listMailMessagesQuery,
  mailAttachmentParam,
  mailMessageParam,
  setMailReadBody,
} from "../schema";

const tags = ["Mail"];
const sessionRequired = errorResponse("The request used an API key");
const messageNotFound = errorResponse(
  "No message with this id belongs to the current user",
);

const listMessagesRoute = createRoute({
  method: "get",
  operationId: "listMailMessages",
  path: "/messages",
  tags,
  summary: "List mail",
  description:
    "Page through the current user's stored INBOX mail, newest first, optionally limited to one account, unread mail or a text search. Items carry a short preview, never the body.",
  middleware: [requireUserSession] as const,
  request: { query: listMailMessagesQuery },
  responses: {
    200: jsonResponse("One page of messages", mailMessagePageSchema),
    400: errorResponse("Invalid filter or page"),
    403: sessionRequired,
  },
});

const unreadCountRoute = createRoute({
  method: "get",
  operationId: "getMailUnreadCount",
  path: "/messages/unread-count",
  tags,
  summary: "Count unread mail",
  description:
    "Count the current user's stored messages that are unread in WK, across all accounts.",
  middleware: [requireUserSession] as const,
  responses: {
    200: jsonResponse("The unread count", mailUnreadCountSchema),
    403: sessionRequired,
  },
});

const getMessageRoute = createRoute({
  method: "get",
  operationId: "getMailMessage",
  path: "/messages/{id}",
  tags,
  summary: "Get mail message",
  description:
    "Get one message with its recipients, sanitized HTML and text bodies and attachment list. Reading it does not mark it read.",
  middleware: [requireUserSession] as const,
  request: { params: mailMessageParam },
  responses: {
    200: jsonResponse("The message", mailMessageSchema),
    403: sessionRequired,
    404: messageNotFound,
  },
});

const setReadRoute = createRoute({
  method: "patch",
  operationId: "setMailMessageRead",
  path: "/messages/{id}/read",
  tags,
  summary: "Mark mail read or unread",
  description:
    "Set a message's read state in WK. The mail server's flags are never changed.",
  middleware: [requireUserSession] as const,
  request: {
    params: mailMessageParam,
    body: {
      required: true,
      content: { "application/json": { schema: setMailReadBody } },
    },
  },
  responses: {
    200: jsonResponse("The updated message", mailMessageSummarySchema),
    403: sessionRequired,
    404: messageNotFound,
  },
});

const openAttachmentRoute = createRoute({
  method: "post",
  operationId: "openMailAttachment",
  path: "/messages/{id}/attachments/{attachmentId}/open",
  tags,
  summary: "Open mail attachment",
  description:
    "Desktop app only. Download one attachment from the mail server (up to 50 MB) and open it with the system's default app. Programs and scripts are shown in their folder instead of opened.",
  middleware: [requireUserSession] as const,
  request: { params: mailAttachmentParam },
  responses: {
    200: jsonResponse("The attachment was opened", mailOpenAttachmentSchema),
    400: errorResponse("Not running as the desktop app"),
    403: sessionRequired,
    404: errorResponse("Attachment not found"),
    409: errorResponse("The message is no longer on the mail server"),
    413: errorResponse("The attachment is over the size limit"),
    502: errorResponse("The mail server could not be reached"),
  },
});

export const mailMessageRoutes = apiRouter()
  .openapi(listMessagesRoute, async (c) => {
    const { accountId, unread, q, limit, offset } = c.req.valid("query");
    return c.json(
      await listMailMessages(c.get("userId"), {
        accountId,
        unreadOnly: unread === "true",
        q: q || undefined,
        limit,
        offset,
      }),
      200,
    );
  })
  .openapi(unreadCountRoute, async (c) =>
    c.json(await getMailUnreadCount(c.get("userId")), 200),
  )
  .openapi(getMessageRoute, async (c) =>
    c.json(await getMailMessage(c.get("userId"), c.req.valid("param").id), 200),
  )
  .openapi(setReadRoute, async (c) =>
    c.json(
      await setMailMessageRead(
        c.get("userId"),
        c.req.valid("param").id,
        c.req.valid("json").isRead,
      ),
      200,
    ),
  )
  .openapi(openAttachmentRoute, async (c) => {
    const { id, attachmentId } = c.req.valid("param");
    return c.json(
      await openMailAttachment(c.get("userId"), id, attachmentId),
      200,
    );
  });
