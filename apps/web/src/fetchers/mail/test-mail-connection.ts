import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";
import type { TestMailConnectionRequest } from "@/types/mail";

async function testMailConnection(json: TestMailConnectionRequest) {
  const response = await client.mail.accounts["test-connection"].$post({
    json,
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default testMailConnection;
