import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";
import type { CreateQuickNoteRequest } from "@/types/quick-note";

async function createQuickNote(json: CreateQuickNoteRequest) {
  const response = await client["quick-note"].$post({ json });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default createQuickNote;
