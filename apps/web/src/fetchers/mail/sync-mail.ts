import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

async function syncMail(accountId?: string) {
  const response = await client.mail.sync.$post({ json: { accountId } });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default syncMail;
