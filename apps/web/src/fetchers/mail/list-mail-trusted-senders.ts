import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

async function listMailTrustedSenders() {
  const response = await client.mail["trusted-senders"].$get();

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default listMailTrustedSenders;
