import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

async function getMailViewCounts(accountId?: string) {
  const response = await client.mail.messages.counts.$get({
    query: { accountId },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default getMailViewCounts;
