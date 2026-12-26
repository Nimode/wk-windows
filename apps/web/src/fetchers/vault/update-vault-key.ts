import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";
import type { UpdateVaultKeyRequest } from "@/types/vault";

async function updateVaultKey(json: UpdateVaultKeyRequest) {
  const response = await client.vault.key.$patch({ json });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default updateVaultKey;
