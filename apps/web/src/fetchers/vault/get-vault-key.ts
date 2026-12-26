import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

async function getVaultKey() {
  const response = await client.vault.key.$get();

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default getVaultKey;
