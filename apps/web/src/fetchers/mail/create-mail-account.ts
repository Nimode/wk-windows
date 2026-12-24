import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";
import type { CreateMailAccountRequest } from "@/types/mail";

async function createMailAccount(json: CreateMailAccountRequest) {
  const response = await client.mail.accounts.$post({ json });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default createMailAccount;
