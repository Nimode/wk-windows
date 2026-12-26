import { describe, expect, it } from "vite-plus/test";
import { defaultPasswordOptions, generatePassword } from "./password-generator";
import { passwordStrength } from "./password-strength";

describe("passwordStrength", () => {
  it("rates common, short and generated passwords", () => {
    expect(passwordStrength("")).toBe(0);
    expect(passwordStrength("password")).toBe(0);
    expect(passwordStrength("aaaaaaaaaaaa")).toBe(0);
    expect(passwordStrength("abc12345")).toBe(2);
    expect(passwordStrength(generatePassword(defaultPasswordOptions))).toBe(4);
  });
});
