import { describe, expect, it, vi } from "vite-plus/test";

// Only the route definitions are under test; nothing touches the database.
vi.mock("../database", () => ({ default: {}, schema: {} }));

const { default: vault } = await import("./index");

describe("vault OpenAPI registration", () => {
  const document = vault.getOpenAPI31Document({
    openapi: "3.1.0",
    info: { title: "vault", version: "test" },
  });
  const operations = Object.entries(document.paths ?? {}).flatMap(
    ([path, item]) =>
      Object.entries(item ?? {}).map(([method, operation]) => ({
        id: `${method.toUpperCase()} ${path} ${(operation as { operationId?: string }).operationId}`,
        description: (operation as { description?: string }).description ?? "",
      })),
  );

  it("documents every route with its operation id", () => {
    expect(operations.map((operation) => operation.id).sort()).toEqual(
      [
        "GET /key getVaultKey",
        "POST /key createVaultKey",
        "PATCH /key updateVaultKey",
        "GET /entries listVaultEntries",
        "POST /entries createVaultEntry",
        "GET /entries/{id} getVaultEntry",
        "PATCH /entries/{id} updateVaultEntry",
        "DELETE /entries/{id} deleteVaultEntry",
      ].sort(),
    );
  });

  it("says the server only stores client-side encrypted data", () => {
    for (const operation of operations) {
      if (operation.id.startsWith("DELETE")) continue;
      expect(operation.description, operation.id).toContain(
        "only data encrypted on the client",
      );
    }
  });
});
