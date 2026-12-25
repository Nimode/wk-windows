import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";
import type { QuickNoteStatus } from "@/types/quick-note";

const PAGE_SIZE = 50;

async function listQuickNotes(status: QuickNoteStatus, offset: number) {
  const response = await client["quick-note"].$get({
    query: { status, limit: String(PAGE_SIZE), offset: String(offset) },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default listQuickNotes;
