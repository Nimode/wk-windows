import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

async function setMailMessageRead(id: string, isRead: boolean) {
  const response = await client.mail.messages[":id"].read.$patch({
    param: { id },
    json: { isRead },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default setMailMessageRead;
