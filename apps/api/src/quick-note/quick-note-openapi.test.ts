import { describe, expect, it, vi } from "vite-plus/test";

// Only the route definitions are under test; nothing touches the database.
vi.mock("../database", () => ({ default: {} }));

const { default: quickNote } = await import("./index");

describe("quick note OpenAPI registration", () => {
  it("documents every route with its operation id", () => {
    const document = quickNote.getOpenAPI31Document({
      openapi: "3.1.0",
      info: { title: "quick-note", version: "test" },
    });
    const operations = Object.entries(document.paths ?? {}).flatMap(
      ([path, item]) =>
        Object.entries(item ?? {}).map(
          ([method, operation]) =>
            `${method.toUpperCase()} ${path} ${(operation as { operationId?: string }).operationId}`,
        ),
    );

    expect(operations.sort()).toEqual(
      [
        "GET / listQuickNotes",
        "POST / createQuickNote",
        "DELETE /done clearDoneQuickNotes",
        "PATCH /{id} updateQuickNote",
        "DELETE /{id} deleteQuickNote",
      ].sort(),
    );
  });
});
