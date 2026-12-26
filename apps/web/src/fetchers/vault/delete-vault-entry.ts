import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

async function deleteVaultEntry(id: string) {
  const response = await client.vault.entries[":id"].$delete({
    param: { id },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default deleteVaultEntry;
