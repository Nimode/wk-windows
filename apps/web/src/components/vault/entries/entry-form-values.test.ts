import { describe, expect, it } from "vite-plus/test";
import {
  CUSTOM_CATEGORY,
  emptyEntryForm,
  entryFormFromEntry,
  entryFormProblem,
  entryPlainFields,
  parseTags,
} from "./entry-form-values";

describe("entry form values", () => {
  it("parses tags split by either comma width or new lines", () => {
    expect(parseTags("dev, ops，Dev\n 运维 ,")).toEqual(["dev", "ops", "运维"]);
  });

  it("reports the first problem", () => {
    const valid = { ...emptyEntryForm, name: "GitHub" };
    expect(entryFormProblem(valid)).toBeNull();
    expect(entryFormProblem(emptyEntryForm)).toBe("nameRequired");
    expect(
      entryFormProblem({
        ...valid,
        category: CUSTOM_CATEGORY,
        customCategory: " ",
      }),
    ).toBe("categoryRequired");
    expect(entryFormProblem({ ...valid, url: "javascript:alert(1)" })).toBe(
      "urlInvalid",
    );
    expect(
      entryFormProblem({
        ...valid,
        tags: Array.from({ length: 11 }, (_, i) => `t${i}`).join(","),
      }),
    ).toBe("tooManyTags");
    expect(entryFormProblem({ ...valid, tags: "x".repeat(41) })).toBe(
      "tagTooLong",
    );
  });

  it("builds plaintext fields without the password or notes", () => {
    const fields = entryPlainFields({
      ...emptyEntryForm,
      name: " NAS ",
      category: CUSTOM_CATEGORY,
      customCategory: "家用",
      username: " admin ",
      password: "secret",
      notes: "private",
      url: " ",
      tags: "home",
    });
    expect(fields).toEqual({
      name: "NAS",
      category: "家用",
      username: "admin",
      url: null,
      tags: ["home"],
      projectId: null,
      autoTypeSubmit: false,
    });
    expect(JSON.stringify(fields)).not.toContain("secret");
    expect(JSON.stringify(fields)).not.toContain("private");
  });

  it("round-trips a custom category through the form", () => {
    const form = entryFormFromEntry(
      {
        name: "NAS",
        category: "家用",
        username: "admin",
        url: null,
        tags: ["a", "b"],
        projectId: "p1",
        autoTypeSubmit: true,
      },
      { password: "pw", notes: "" },
    );
    expect(form).toMatchObject({
      category: CUSTOM_CATEGORY,
      customCategory: "家用",
      tags: "a, b",
      url: "",
    });
    expect(entryPlainFields(form).category).toBe("家用");
  });
});
