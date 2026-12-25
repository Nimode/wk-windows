import {
  apiRouter,
  createRoute,
  errorResponse,
  jsonResponse,
} from "../../openapi";
import { requireUserSession } from "../../utils/require-user-session";
import { applyMailMessageAction } from "../controllers/apply-message-action";
import { emptyMailTrash } from "../controllers/empty-trash";
import { getMailMessage } from "../controllers/get-message";
import { getMailUnreadCount } from "../controllers/get-unread-count";
import { getMailViewCounts } from "../controllers/get-view-counts";
import { listMailMessages } from "../controllers/list-messages";
import { openMailAttachment } from "../controllers/open-attachment";
import { setMailMessageRead } from "../controllers/set-message-read";
import {
  mailActionResultSchema,
  mailMessagePageSchema,
  mailMessageSchema,
  mailMessageSummarySchema,
  mailOpenAttachmentSchema,
  mailUnreadCountSchema,
  mailViewCountsSchema,
} from "../response";
import {
  emptyMailTrashBody,
  listMailMessagesQuery,
  mailAttachmentParam,
  mailMessageActionBody,
  mailMessageParam,
  mailViewCountsQuery,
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
    "Page through one view of the current user's stored mail (INBOX, starred INBOX mail or Trash), newest first, optionally limited to one account, unread mail or a text search. Items carry a short preview, never the body.",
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
    "Count the current user's unread INBOX messages across all accounts. Trash is not counted.",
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
    "Get one message with its recipients, sanitized HTML and text bodies, attachment list and whether its remote images may load. Reading it does not mark it read.",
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
    "Mark a message read or unread in WK and set or clear its \\Seen flag on the mail server. When the server refuses, WK's state is rolled back and the request fails with 502.",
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
    502: errorResponse(
      "The mail server could not be reached or refused the change",
    ),
  },
});

const viewCountsRoute = createRoute({
  method: "get",
  operationId: "getMailViewCounts",
  path: "/messages/counts",
  tags,
  summary: "Count mail per view",
  description:
    "Unread INBOX, starred INBOX and Trash message counts of the current user, optionally for one account.",
  middleware: [requireUserSession] as const,
  request: { query: mailViewCountsQuery },
  responses: {
    200: jsonResponse("The counts", mailViewCountsSchema),
    403: sessionRequired,
  },
});

const messageActionRoute = createRoute({
  method: "post",
  operationId: "applyMailMessageAction",
  path: "/messages/actions",
  tags,
  summary: "Act on mail messages",
  description:
    "Mark read or unread, star or unstar, move to Trash, restore from Trash, or permanently delete up to 500 of the current user's messages. WK changes first and the mail server follows, one connection per account and one command per mailbox; parts the server refuses are rolled back and reported per account and mailbox.",
  middleware: [requireUserSession] as const,
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: mailMessageActionBody } },
    },
  },
  responses: {
    200: jsonResponse(
      "Outcome per account and mailbox",
      mailActionResultSchema,
    ),
    400: errorResponse("Invalid action or too many ids"),
    403: sessionRequired,
  },
});

const emptyTrashRoute = createRoute({
  method: "post",
  operationId: "emptyMailTrash",
  path: "/trash/empty",
  tags,
  summary: "Empty mail Trash",
  description:
    "Permanently delete every Trash message WK has stored, for one account or all of the current user's accounts. Only those messages are expunged on the server; the folder itself stays.",
  middleware: [requireUserSession] as const,
  request: {
    body: {
      required: false,
      content: { "application/json": { schema: emptyMailTrashBody } },
    },
  },
  responses: {
    200: jsonResponse("Outcome per account", mailActionResultSchema),
    403: sessionRequired,
    404: errorResponse(
      "No mail account with this id belongs to the current user",
    ),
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
    const { view, accountId, unread, q, limit, offset } = c.req.valid("query");
    return c.json(
      await listMailMessages(c.get("userId"), {
        view,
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
  .openapi(viewCountsRoute, async (c) =>
    c.json(
      await getMailViewCounts(c.get("userId"), c.req.valid("query").accountId),
      200,
    ),
  )
  .openapi(messageActionRoute, async (c) => {
    const { action, ids, opened } = c.req.valid("json");
    return c.json(
      await applyMailMessageAction(c.get("userId"), action, ids, { opened }),
      200,
    );
  })
  .openapi(emptyTrashRoute, async (c) =>
    c.json(
      await emptyMailTrash(c.get("userId"), c.req.valid("json")?.accountId),
      200,
    ),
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
        { opened: c.req.valid("json").opened },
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
