import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

async function reorderMailAccounts(ids: string[]) {
  const response = await client.mail.accounts.reorder.$post({
    json: { ids },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default reorderMailAccounts;
