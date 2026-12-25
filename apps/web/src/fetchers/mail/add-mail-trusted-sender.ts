import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

async function addMailTrustedSender(address: string) {
  const response = await client.mail["trusted-senders"].$post({
    json: { address },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default addMailTrustedSender;
