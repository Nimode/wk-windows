import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";
import type { MailSettings } from "@/types/mail";

async function updateMailSettings(json: Partial<MailSettings>) {
  const response = await client.mail.settings.$patch({ json });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default updateMailSettings;
