import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

async function clearDoneQuickNotes() {
  const response = await client["quick-note"].done.$delete();

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default clearDoneQuickNotes;
