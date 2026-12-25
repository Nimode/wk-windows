import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";
import type { MailMessageActionRequest } from "@/types/mail";

async function applyMailMessageAction(json: MailMessageActionRequest) {
  const response = await client.mail.messages.actions.$post({ json });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default applyMailMessageAction;
