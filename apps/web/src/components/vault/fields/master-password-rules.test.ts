import { describe, expect, it } from "vite-plus/test";
import { masterPasswordProblem } from "./master-password-rules";

describe("masterPasswordProblem", () => {
  it("needs eight characters and a matching confirmation", () => {
    expect(masterPasswordProblem("short", "short")).toBe("tooShort");
    expect(masterPasswordProblem("long enough", "long enougj")).toBe(
      "mismatch",
    );
    expect(
      masterPasswordProblem("长长长长长长长长", "长长长长长长长长"),
    ).toBeNull();
  });
});
