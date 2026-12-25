import { describe, expect, it } from "vite-plus/test";
import en from "@i18n/en-US.json";
import zh from "@i18n/zh-CN.json";

// The in-app notification center is called Notifications now; the sidebar
// slot it had belongs to quick notes.
describe("notifications page copy", () => {
  it("names the page Notifications in both languages", () => {
    expect(en.notifications.inbox.pageTitle).toBe("Notifications");
    expect(zh.notifications.inbox.pageTitle).toBe("通知");
    expect(zh.notifications.inbox.back).toBe("通知");
    expect(zh.navigation.shortcuts.items.goToInbox).toBe("前往通知");
  });

  it("no longer has a sidebar Inbox label", () => {
    expect("inbox" in en.navigation.sidebar).toBe(false);
    expect(zh.navigation.sidebar.quickNotes).toBe("随手记");
  });
});
