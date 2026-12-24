import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

async function getMailUnreadCount() {
  const response = await client.mail.messages["unread-count"].$get();

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default getMailUnreadCount;
