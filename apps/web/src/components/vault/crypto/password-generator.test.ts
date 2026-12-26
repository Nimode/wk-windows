import { describe, expect, it } from "vite-plus/test";
import {
  generatePassword,
  PASSWORD_CHARSETS,
  PASSWORD_LENGTH_DEFAULT,
  defaultPasswordOptions,
  randomIndex,
} from "./password-generator";

describe("generatePassword", () => {
  it("defaults to 20 characters from every set", () => {
    const password = generatePassword(defaultPasswordOptions);
    expect(password).toHaveLength(PASSWORD_LENGTH_DEFAULT);
    for (const set of Object.values(PASSWORD_CHARSETS)) {
      expect([...password].some((char) => set.includes(char))).toBe(true);
    }
  });

  it("clamps the length to 8–64", () => {
    expect(
      generatePassword({ ...defaultPasswordOptions, length: 2 }),
    ).toHaveLength(8);
    expect(
      generatePassword({ ...defaultPasswordOptions, length: 500 }),
    ).toHaveLength(64);
    expect(
      generatePassword({ ...defaultPasswordOptions, length: 33 }),
    ).toHaveLength(33);
  });

  it("only uses the chosen character sets", () => {
    const digits = generatePassword({
      length: 40,
      upper: false,
      lower: false,
      digits: true,
      symbols: false,
    });
    expect(digits).toMatch(/^[0-9]{40}$/);
    const letters = generatePassword({
      length: 40,
      upper: true,
      lower: true,
      digits: false,
      symbols: false,
    });
    expect(letters).toMatch(/^[A-Za-z]{40}$/);
    expect(() =>
      generatePassword({
        length: 20,
        upper: false,
        lower: false,
        digits: false,
        symbols: false,
      }),
    ).toThrow();
  });

  it("spreads characters evenly across the pool", () => {
    const counts = new Map<string, number>();
    const options = {
      length: 64,
      upper: false,
      lower: false,
      digits: true,
      symbols: false,
    };
    const rounds = 500;
    for (let round = 0; round < rounds; round += 1) {
      for (const char of generatePassword(options)) {
        counts.set(char, (counts.get(char) ?? 0) + 1);
      }
    }
    const expected = (rounds * 64) / 10;
    expect(counts.size).toBe(10);
    for (const count of counts.values()) {
      // Far wider than the ~1% standard deviation, so the test is not flaky.
      expect(Math.abs(count - expected) / expected).toBeLessThan(0.1);
    }
  });
});

describe("randomIndex", () => {
  it("rejects values that would bias the result", () => {
    // 2^32 % 3 = 1, so the top value 2^32 - 1 must be rejected.
    const values = [2 ** 32 - 1, 7];
    expect(randomIndex(3, () => values.shift() ?? 0)).toBe(1);
  });
});
