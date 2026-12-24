import { describe, expect, it } from "vite-plus/test";
import { getLocalizedDeliveryContent } from "./delivery-copy";

describe("getLocalizedDeliveryContent", () => {
  it("uses the recipient's locale", () => {
    expect(
      getLocalizedDeliveryContent(
        "task_assignee_changed",
        { taskTitle: "Fix login" },
        "zh-CN",
      ),
    ).toEqual({
      title: "任务已指派给你",
      body: "你已被指派到任务：Fix login",
    });
  });

  it("falls back to English for a missing or unknown locale", () => {
    expect(
      getLocalizedDeliveryContent("task_overdue", { taskTitle: "A" }, null),
    ).toEqual({ title: "Task overdue", body: "A is past its due date" });
    expect(
      getLocalizedDeliveryContent("task_overdue", { taskTitle: "A" }, "xx"),
    ).toEqual({ title: "Task overdue", body: "A is past its due date" });
  });

  it("matches a language-only locale", () => {
    expect(
      getLocalizedDeliveryContent("task_overdue", { taskTitle: "A" }, "zh")
        ?.title,
    ).toBe(
      getLocalizedDeliveryContent("task_overdue", { taskTitle: "A" }, "zh-CN")
        ?.title,
    );
  });

  it("localizes status labels and reminder lead time", () => {
    expect(
      getLocalizedDeliveryContent(
        "task_status_changed",
        { taskTitle: "A", oldStatus: "to-do", newStatus: "custom_col" },
        "en-US",
      )?.body,
    ).toBe('Task "A" status changed from "To Do" to "Custom Col"');
    expect(
      getLocalizedDeliveryContent(
        "due_date_reminder",
        { taskTitle: "A", leadTimeMinutes: 120 },
        "en-US",
      )?.body,
    ).toBe("A is due in 2 hours");
  });

  it("picks the time entry body by whether a task is known", () => {
    expect(
      getLocalizedDeliveryContent("time_entry_created", {}, "en-US")?.body,
    ).toBe("Time tracking started on a task");
  });

  it("uses the locale's wording for the reminder lead time", () => {
    const body = (minutes: number) =>
      getLocalizedDeliveryContent(
        "due_date_reminder",
        { taskTitle: "A", leadTimeMinutes: minutes },
        "zh-CN",
      )?.body;
    expect(body(0)).toBe("A 即将到期");
    expect(body(60)).toBe("A 将在 1 小时 后到期");
    expect(body(120)).toBe("A 将在 2 小时 后到期");
  });

  it.each([
    [1, "1 minute"],
    [59, "59 minutes"],
    [61, "1 hour, 1 minute"],
    [119, "1 hour, 59 minutes"],
    [1439, "23 hours, 59 minutes"],
    [1440, "1 day"],
    [1441, "1 day, 1 minute"],
    [1500, "1 day, 1 hour"],
    [43199, "29 days, 23 hours, 59 minutes"],
  ] as const)(
    "formats all remaining units for %i minutes",
    (leadTimeMinutes, expected) => {
      const data = Object.freeze({ taskTitle: "A", leadTimeMinutes });
      expect(
        getLocalizedDeliveryContent("due_date_reminder", data, "en-US")?.body,
      ).toBe(`A is due in ${expected}`);
    },
  );

  it.each([null, undefined, "", "   "])(
    "localizes an unnamed mention author (%j)",
    (mentionerName) => {
      expect(
        getLocalizedDeliveryContent(
          "task_mention",
          { mentionerName, taskTitle: "A" },
          "zh-CN",
        ),
      ).toEqual({
        title: "某人 提到了你",
        body: "某人 在 A 中提到了你",
      });
    },
  );

  it("preserves named authors and uses the recipient's anonymous label", () => {
    expect(
      getLocalizedDeliveryContent(
        "task_mention",
        { mentionerName: "Ada", taskTitle: "A" },
        "zh-CN",
      )?.title,
    ).toBe("Ada 提到了你");
    expect(
      getLocalizedDeliveryContent("task_mention", { taskTitle: "A" }, "zh-CN")
        ?.title,
    ).toBe("某人 提到了你");
    expect(
      getLocalizedDeliveryContent("task_mention", { taskTitle: "A" }, "xx")
        ?.title,
    ).toBe("Someone mentioned you");
  });

  it("returns null when another required placeholder is missing", () => {
    expect(
      getLocalizedDeliveryContent(
        "task_mention",
        { mentionerName: "Ada", taskTitle: null },
        "zh-CN",
      ),
    ).toBeNull();
  });

  it("returns null for types without copy", () => {
    expect(getLocalizedDeliveryContent("custom", {}, "en-US")).toBeNull();
    expect(
      getLocalizedDeliveryContent("constructor", { taskTitle: "A" }, "en-US"),
    ).toBeNull();
  });

  it("treats a column slug named like an object key as a custom column", () => {
    expect(
      getLocalizedDeliveryContent(
        "task_status_changed",
        { taskTitle: "A", oldStatus: "to-do", newStatus: "constructor" },
        "en-US",
      )?.body,
    ).toBe('Task "A" status changed from "To Do" to "Constructor"');
  });
});
