import { describe, expect, it } from "vite-plus/test";
import {
  NOTE_TASK_TITLE_MAX_LENGTH,
  buildTaskFromNote,
} from "./build-task-from-note";

const lines = {
  from: (from: string) => `发件人：${from}`,
  subject: (subject: string) => `主题：${subject}`,
};

describe("buildTaskFromNote", () => {
  it("uses a one-line note as the title only", () => {
    expect(buildTaskFromNote("  买牛奶  ", null, lines)).toEqual({
      title: "买牛奶",
      description: "",
    });
  });

  it("moves the remaining lines into the description", () => {
    expect(
      buildTaskFromNote("周报\n- 本周进展\n- 下周计划\n", null, lines),
    ).toEqual({ title: "周报", description: "- 本周进展\n- 下周计划" });
  });

  it("cuts a long first line and keeps it whole in the description", () => {
    const long = "字".repeat(NOTE_TASK_TITLE_MAX_LENGTH + 5);
    const result = buildTaskFromNote(`${long}\n细节`, null, lines);
    expect(Array.from(result.title)).toHaveLength(NOTE_TASK_TITLE_MAX_LENGTH);
    expect(result.description).toBe(`${long}\n\n细节`);
  });

  it("does not split surrogate pairs when cutting", () => {
    const emoji = "😀".repeat(NOTE_TASK_TITLE_MAX_LENGTH + 1);
    const { title } = buildTaskFromNote(emoji, null, lines);
    expect(title).toBe("😀".repeat(NOTE_TASK_TITLE_MAX_LENGTH));
  });

  it("appends the sender and subject of a note from mail", () => {
    expect(
      buildTaskFromNote(
        "邮件：发票\n发件人：财务 <bill@example.com>",
        { from: "财务 <bill@example.com>", subject: "发票" },
        lines,
      ),
    ).toEqual({
      title: "邮件：发票",
      description:
        "发件人：财务 <bill@example.com>\n\n发件人：财务 <bill@example.com>\n主题：发票",
    });
  });

  it("skips mail details that are unknown", () => {
    expect(
      buildTaskFromNote("回复客户", { from: "", subject: null }, lines),
    ).toEqual({ title: "回复客户", description: "" });
  });
});
