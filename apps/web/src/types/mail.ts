import type { client } from "@kaneo/libs";
import type { InferRequestType, InferResponseType } from "hono/client";

type MailClient = (typeof client)["mail"];

export type MailAccount = InferResponseType<
  MailClient["accounts"]["$get"],
  200
>[number];

export type MailProvider = MailAccount["provider"];

export type MailErrorCode = NonNullable<MailAccount["lastSyncErrorCode"]>;

export type CreateMailAccountRequest = InferRequestType<
  MailClient["accounts"]["$post"]
>["json"];

export type UpdateMailAccountRequest = InferRequestType<
  MailClient["accounts"][":id"]["$patch"]
>["json"];

export type TestMailConnectionRequest = InferRequestType<
  MailClient["accounts"]["test-connection"]["$post"]
>["json"];

export type MailConnectionTest = InferResponseType<
  MailClient["accounts"]["test-connection"]["$post"],
  200
>;

export type MailMessagePage = InferResponseType<
  MailClient["messages"]["$get"],
  200
>;

export type MailMessageSummary = MailMessagePage["items"][number];

export type MailMessage = InferResponseType<
  MailClient["messages"][":id"]["$get"],
  200
>;

export type MailAttachment = MailMessage["attachments"][number];

export type MailView = NonNullable<
  InferRequestType<MailClient["messages"]["$get"]>["query"]["view"]
>;

export type MailFolder = MailMessageSummary["folder"];

export type MailMessageActionRequest = InferRequestType<
  MailClient["messages"]["actions"]["$post"]
>["json"];

export type MailMessageAction = MailMessageActionRequest["action"];

export type MailActionResult = InferResponseType<
  MailClient["messages"]["actions"]["$post"],
  200
>;

export type MailViewCounts = InferResponseType<
  MailClient["messages"]["counts"]["$get"],
  200
>;

export type MailSettings = InferResponseType<
  MailClient["settings"]["$get"],
  200
>;

export type MailTrustedSender = InferResponseType<
  MailClient["trusted-senders"]["$get"],
  200
>[number];

/** List filters; mail is always viewed one account at a time. */
export type MailMessageFilters = {
  view: MailView;
  accountId: string;
  unreadOnly: boolean;
  q: string;
};
