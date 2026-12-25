import { describe, expect, it } from "vite-plus/test";
import { summarizeMailAction } from "./summarize-mail-action";

describe("summarizeMailAction", () => {
  it("adds up successes and groups failures per account", () => {
    expect(
      summarizeMailAction({
        outcomes: [
          {
            accountId: "a",
            folder: "inbox",
            ok: true,
            count: 3,
            errorCode: null,
            message: null,
          },
          {
            accountId: "b",
            folder: "inbox",
            ok: false,
            count: 2,
            errorCode: "timeout",
            message: "slow",
          },
          {
            accountId: "b",
            folder: "trash",
            ok: false,
            count: 1,
            errorCode: "mailbox_changed",
            message: null,
          },
        ],
        failedIds: ["x", "y", "z"],
        skipped: 0,
      }),
    ).toEqual({
      succeeded: 3,
      failed: 3,
      failures: [
        { accountId: "b", count: 3, errorCode: "timeout", message: "slow" },
      ],
    });
  });
});
