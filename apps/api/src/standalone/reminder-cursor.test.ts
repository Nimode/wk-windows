import { describe, expect, it } from "vite-plus/test";
import { formatReminderCursor, parseReminderCursor } from "./reminder-cursor";

describe("parseReminderCursor", () => {
  it("reads a time with microseconds and an id", () => {
    expect(parseReminderCursor("2026-03-01T08:00:00.123456Z~n_1")).toEqual({
      createdAt: "2026-03-01T08:00:00.123456Z",
      id: "n_1",
    });
  });

  it("accepts a bare time and an empty id", () => {
    expect(parseReminderCursor("2026-03-01T08:00:00Z")).toEqual({
      createdAt: "2026-03-01T08:00:00Z",
      id: "",
    });
    expect(parseReminderCursor("2026-03-01T08:00:00.5Z~")).toEqual({
      createdAt: "2026-03-01T08:00:00.5Z",
      id: "",
    });
  });

  it("treats a missing value as no cursor", () => {
    expect(parseReminderCursor(undefined)).toBeUndefined();
    expect(parseReminderCursor("")).toBeUndefined();
  });

  it("rejects anything else", () => {
    for (const value of [
      "yesterday",
      "2026-03-01",
      "2026-03-01T08:00:00+08:00",
      "2026-13-45T99:00:00Z",
      "2026-03-01T08:00:00Z~bad id",
      "2026-03-01T08:00:00Z~'; DROP TABLE x; --",
    ]) {
      expect(parseReminderCursor(value)).toBeNull();
    }
  });

  it("round-trips a formatted cursor", () => {
    const cursor = formatReminderCursor("2026-03-01T08:00:00.000001Z", "abc");
    expect(parseReminderCursor(cursor)).toEqual({
      createdAt: "2026-03-01T08:00:00.000001Z",
      id: "abc",
    });
  });
});
