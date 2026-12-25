import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

async function removeMailTrustedSender(id: string) {
  const response = await client.mail["trusted-senders"][":id"].$delete({
    param: { id },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default removeMailTrustedSender;
