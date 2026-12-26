import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";
import type { CreateVaultKeyRequest } from "@/types/vault";

async function createVaultKey(json: CreateVaultKeyRequest) {
  const response = await client.vault.key.$post({ json });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default createVaultKey;
