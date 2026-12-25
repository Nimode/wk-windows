import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

async function emptyMailTrash(accountId?: string) {
  const response = await client.mail.trash.empty.$post({ json: { accountId } });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default emptyMailTrash;
