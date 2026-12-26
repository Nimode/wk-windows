import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";
import type { UpdateVaultEntryRequest } from "@/types/vault";

async function updateVaultEntry(id: string, json: UpdateVaultEntryRequest) {
  const response = await client.vault.entries[":id"].$patch({
    param: { id },
    json,
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default updateVaultEntry;
