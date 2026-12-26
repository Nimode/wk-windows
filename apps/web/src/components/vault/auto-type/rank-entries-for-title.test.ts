import { describe, expect, it } from "vite-plus/test";
import {
  rankEntriesForTitle,
  scoreEntryForTitle,
} from "./rank-entries-for-title";

const entries = [
  { id: "a", name: "Aliyun console", url: "https://signin.aliyun.com" },
  { id: "g", name: "GitHub work", url: "https://github.com/login" },
  { id: "m", name: "QQ 邮箱", url: "https://mail.qq.com" },
  { id: "z", name: "Zabbix", url: null },
];

describe("rankEntriesForTitle", () => {
  it("puts the entry whose host appears in the title first", () => {
    const ranked = rankEntriesForTitle(
      entries,
      "Sign in to GitHub · GitHub - github.com — Mozilla Firefox",
    );
    expect(ranked[0]?.id).toBe("g");
    expect(ranked).toHaveLength(entries.length);
  });

  it("matches a site name without the domain, and name tokens", () => {
    expect(rankEntriesForTitle(entries, "GitHub - Google Chrome")[0]?.id).toBe(
      "g",
    );
    expect(rankEntriesForTitle(entries, "Zabbix: Dashboard")[0]?.id).toBe("z");
    expect(rankEntriesForTitle(entries, "QQ邮箱 - 登录")[0]?.id).toBe("m");
  });

  it("scores nothing for an unrelated window and keeps name order", () => {
    expect(scoreEntryForTitle(entries[1]!, "Untitled - Notepad")).toBe(0);
    expect(
      rankEntriesForTitle(entries, "Untitled - Notepad").map(
        (entry) => entry.id,
      ),
    ).toEqual(["a", "g", "m", "z"]);
  });
});
