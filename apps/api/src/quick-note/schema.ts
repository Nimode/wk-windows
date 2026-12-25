import { pagingNumber, z } from "../openapi";
import {
  QUICK_NOTE_MAX_LENGTH,
  QUICK_NOTE_PAGE_DEFAULT,
  QUICK_NOTE_PAGE_MAX,
} from "./limits";

const id = z.string().min(1).max(64);

const content = z
  .string()
  .trim()
  .min(1)
  .max(QUICK_NOTE_MAX_LENGTH)
  .openapi({
    description: `The note text, 1 to ${QUICK_NOTE_MAX_LENGTH} characters after trimming. Line breaks are kept.`,
  });

export const quickNoteParam = z.object({ id });

export const listQuickNotesQuery = z.object({
  status: z.enum(["open", "done"]).default("open").openapi({
    description: "`open` lists notes still to do, `done` the completed ones.",
  }),
  limit: pagingNumber(1, QUICK_NOTE_PAGE_MAX, QUICK_NOTE_PAGE_DEFAULT),
  offset: pagingNumber(0, 100_000, 0),
});

export const createQuickNoteBody = z.object({
  content,
  sourceMailMessageId: id.optional().openapi({
    description:
      "The current user's mail message the note was made from. Another user's or an unknown message is rejected with 404.",
  }),
});

export const updateQuickNoteBody = z
  .object({
    content: content.optional(),
    isDone: z.boolean().optional().openapi({
      description:
        "Complete the note, or restore it to the open list. Completing records the time.",
    }),
    convertedTaskId: id.nullable().optional().openapi({
      description:
        "The task the note was turned into, or null to unlink it. The task must exist and be readable by the current user.",
    }),
  })
  .refine((body) => Object.keys(body).length > 0, {
    message: "Provide at least one field",
  });

export type ListQuickNotesInput = z.infer<typeof listQuickNotesQuery>;
export type CreateQuickNoteInput = z.infer<typeof createQuickNoteBody>;
export type UpdateQuickNoteInput = z.infer<typeof updateQuickNoteBody>;
