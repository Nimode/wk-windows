import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

async function openMailAttachment(messageId: string, attachmentId: string) {
  const response = await client.mail.messages[":id"].attachments[
    ":attachmentId"
  ].open.$post({ param: { id: messageId, attachmentId } });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default openMailAttachment;
