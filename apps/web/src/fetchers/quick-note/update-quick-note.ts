import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";
import type { UpdateQuickNoteRequest } from "@/types/quick-note";

async function updateQuickNote(id: string, json: UpdateQuickNoteRequest) {
  const response = await client["quick-note"][":id"].$patch({
    param: { id },
    json,
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default updateQuickNote;
