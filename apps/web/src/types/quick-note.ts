import type { client } from "@kaneo/libs";
import type { InferRequestType, InferResponseType } from "hono/client";

type QuickNoteClient = (typeof client)["quick-note"];

export type QuickNoteList = InferResponseType<QuickNoteClient["$get"], 200>;

export type QuickNote = QuickNoteList["items"][number];

export type QuickNoteStatus = NonNullable<
  InferRequestType<QuickNoteClient["$get"]>["query"]["status"]
>;

export type CreateQuickNoteRequest = InferRequestType<
  QuickNoteClient["$post"]
>["json"];

export type UpdateQuickNoteRequest = InferRequestType<
  QuickNoteClient[":id"]["$patch"]
>["json"];
