import {
  apiRouter,
  createRoute,
  errorResponse,
  jsonResponse,
} from "../openapi";
import { requireUserSession } from "../utils/require-user-session";
import { clearDoneQuickNotes } from "./controllers/clear-done-quick-notes";
import { createQuickNote } from "./controllers/create-quick-note";
import { deleteQuickNote } from "./controllers/delete-quick-note";
import { listQuickNotes } from "./controllers/list-quick-notes";
import { updateQuickNote } from "./controllers/update-quick-note";
import {
  quickNoteDeleteResultSchema,
  quickNoteListSchema,
  quickNoteSchema,
} from "./response";
import {
  createQuickNoteBody,
  listQuickNotesQuery,
  quickNoteParam,
  updateQuickNoteBody,
} from "./schema";

const tags = ["Quick notes"];
const sessionRequired = errorResponse("The request used an API key");
const noteNotFound = errorResponse(
  "No quick note with this id belongs to the current user",
);

const listRoute = createRoute({
  method: "get",
  operationId: "listQuickNotes",
  path: "/",
  tags,
  summary: "List quick notes",
  description:
    "List the current user's open or completed quick notes, newest first. Quick notes belong to the user, not to a workspace. API keys are rejected.",
  middleware: [requireUserSession] as const,
  request: { query: listQuickNotesQuery },
  responses: {
    200: jsonResponse("A page of the user's quick notes", quickNoteListSchema),
    400: errorResponse("Invalid request"),
    403: sessionRequired,
  },
});

const createRouteDef = createRoute({
  method: "post",
  operationId: "createQuickNote",
  path: "/",
  tags,
  summary: "Create quick note",
  description:
    "Capture a quick note for the current user, optionally made from one of their mail messages.",
  middleware: [requireUserSession] as const,
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: createQuickNoteBody } },
    },
  },
  responses: {
    200: jsonResponse("The created note", quickNoteSchema),
    400: errorResponse("Invalid request"),
    403: sessionRequired,
    404: errorResponse(
      "The source mail message does not belong to the current user",
    ),
  },
});

const clearDoneRoute = createRoute({
  method: "delete",
  operationId: "clearDoneQuickNotes",
  path: "/done",
  tags,
  summary: "Clear completed quick notes",
  description:
    "Permanently delete all of the current user's completed quick notes. Open notes are kept. This cannot be undone.",
  middleware: [requireUserSession] as const,
  responses: {
    200: jsonResponse(
      "How many notes were deleted",
      quickNoteDeleteResultSchema,
    ),
    403: sessionRequired,
  },
});

const updateRoute = createRoute({
  method: "patch",
  operationId: "updateQuickNote",
  path: "/{id}",
  tags,
  summary: "Update quick note",
  description:
    "Edit a note's text, complete or restore it, or link it to the task it was turned into. Omitted fields are unchanged. A linked task must exist and be readable by the current user.",
  middleware: [requireUserSession] as const,
  request: {
    params: quickNoteParam,
    body: {
      required: true,
      content: { "application/json": { schema: updateQuickNoteBody } },
    },
  },
  responses: {
    200: jsonResponse("The updated note", quickNoteSchema),
    400: errorResponse("Invalid request, or the task cannot be linked"),
    403: sessionRequired,
    404: noteNotFound,
  },
});

const deleteRoute = createRoute({
  method: "delete",
  operationId: "deleteQuickNote",
  path: "/{id}",
  tags,
  summary: "Delete quick note",
  description: "Permanently delete one of the current user's quick notes.",
  middleware: [requireUserSession] as const,
  request: { params: quickNoteParam },
  responses: {
    200: jsonResponse("The note was deleted", quickNoteDeleteResultSchema),
    403: sessionRequired,
    404: noteNotFound,
  },
});

// User-scoped, not workspace-scoped: every query filters on the caller.
// `/done` is registered before `/{id}` so it is not read as a note id.
const quickNote = apiRouter()
  .openapi(listRoute, async (c) =>
    c.json(await listQuickNotes(c.get("userId"), c.req.valid("query")), 200),
  )
  .openapi(createRouteDef, async (c) =>
    c.json(await createQuickNote(c.get("userId"), c.req.valid("json")), 200),
  )
  .openapi(clearDoneRoute, async (c) =>
    c.json(await clearDoneQuickNotes(c.get("userId")), 200),
  )
  .openapi(updateRoute, async (c) =>
    c.json(
      await updateQuickNote(
        c.get("userId"),
        c.req.valid("param").id,
        c.req.valid("json"),
      ),
      200,
    ),
  )
  .openapi(deleteRoute, async (c) =>
    c.json(
      await deleteQuickNote(c.get("userId"), c.req.valid("param").id),
      200,
    ),
  );

export default quickNote;
