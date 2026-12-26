import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";
import type { CreateVaultEntryRequest } from "@/types/vault";

async function createVaultEntry(json: CreateVaultEntryRequest) {
  const response = await client.vault.entries.$post({ json });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default createVaultEntry;
