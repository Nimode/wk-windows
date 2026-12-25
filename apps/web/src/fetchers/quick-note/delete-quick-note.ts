import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

async function deleteQuickNote(id: string) {
  const response = await client["quick-note"][":id"].$delete({
    param: { id },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default deleteQuickNote;
