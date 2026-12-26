import { describe, expect, it } from "vite-plus/test";
import { entryUrlHost } from "./entry-url-host";

describe("entryUrlHost", () => {
  it("drops the scheme, path and a leading www", () => {
    expect(entryUrlHost("https://www.github.com/login?x=1")).toBe("github.com");
    expect(entryUrlHost("http://10.0.0.5:8080/admin")).toBe("10.0.0.5");
  });

  it("returns null for missing or broken URLs", () => {
    expect(entryUrlHost(null)).toBeNull();
    expect(entryUrlHost("")).toBeNull();
    expect(entryUrlHost("not a url")).toBeNull();
  });
});
