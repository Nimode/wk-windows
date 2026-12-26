import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

async function getVaultEntry(id: string) {
  const response = await client.vault.entries[":id"].$get({ param: { id } });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default getVaultEntry;
