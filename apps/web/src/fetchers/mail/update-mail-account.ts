import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";
import type { UpdateMailAccountRequest } from "@/types/mail";

async function updateMailAccount(id: string, json: UpdateMailAccountRequest) {
  const response = await client.mail.accounts[":id"].$patch({
    param: { id },
    json,
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default updateMailAccount;
