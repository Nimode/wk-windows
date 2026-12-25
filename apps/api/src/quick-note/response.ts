import { nullableResponseTimestamp, responseTimestamp, z } from "../openapi";

export const quickNoteSchema = z
  .object({
    id: z.string(),
    content: z.string(),
    isDone: z.boolean(),
    doneAt: nullableResponseTimestamp,
    convertedTaskId: z.string().nullable(),
    convertedTask: z
      .object({
        id: z.string(),
        title: z.string(),
        projectId: z.string(),
        workspaceId: z.string(),
      })
      .nullable()
      .openapi({
        description:
          "The linked task, when it still exists in a workspace the user belongs to.",
      }),
    sourceMail: z
      .object({
        id: z.string(),
        accountId: z.string(),
        subject: z.string().nullable(),
        fromName: z.string().nullable(),
        fromAddress: z.string().nullable(),
      })
      .nullable()
      .openapi({
        description:
          "The mail message the note was made from, while it is still stored.",
      }),
    createdAt: responseTimestamp,
    updatedAt: responseTimestamp,
  })
  .openapi("QuickNote");

export const quickNoteListSchema = z
  .object({
    items: z.array(quickNoteSchema),
    nextOffset: z.number().int().nullable().openapi({
      description: "Offset of the next page, or null on the last page.",
    }),
  })
  .openapi("QuickNoteList");

export const quickNoteDeleteResultSchema = z
  .object({
    deleted: z.number().int().openapi({
      description: "How many notes were deleted.",
    }),
  })
  .openapi("QuickNoteDeleteResult");

export type QuickNote = z.infer<typeof quickNoteSchema>;
