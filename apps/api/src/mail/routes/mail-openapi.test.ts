import { describe, expect, it, vi } from "vite-plus/test";

// Only the route definitions are under test; nothing touches the database.
vi.mock("../../database", () => ({ default: {} }));

const { default: mail } = await import("../index");

describe("mail OpenAPI registration", () => {
  it("documents every mail route with its operation id", () => {
    const document = mail.getOpenAPI31Document({
      openapi: "3.1.0",
      info: { title: "mail", version: "test" },
    });
    const operations = Object.entries(document.paths ?? {}).flatMap(
      ([path, item]) =>
        Object.entries(item ?? {}).map(
          ([method, operation]) =>
            `${method.toUpperCase()} ${path} ${(operation as { operationId?: string }).operationId}`,
        ),
    );

    expect(operations).toEqual(
      expect.arrayContaining([
        "GET /accounts listMailAccounts",
        "POST /accounts/reorder reorderMailAccounts",
        "GET /messages listMailMessages",
        "GET /messages/counts getMailViewCounts",
        "POST /messages/actions applyMailMessageAction",
        "POST /trash/empty emptyMailTrash",
        "PATCH /messages/{id}/read setMailMessageRead",
        "GET /settings getMailSettings",
        "PATCH /settings updateMailSettings",
        "GET /trusted-senders listMailTrustedSenders",
        "POST /trusted-senders addMailTrustedSender",
        "DELETE /trusted-senders/{id} removeMailTrustedSender",
      ]),
    );
  });
});
