import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

async function listMailAccounts() {
  const response = await client.mail.accounts.$get();

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default listMailAccounts;
