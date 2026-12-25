import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

async function getMailSettings() {
  const response = await client.mail.settings.$get();

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default getMailSettings;
