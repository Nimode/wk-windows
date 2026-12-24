import { describe, expect, it } from "vite-plus/test";
import { getInvitationEmailSubject } from "./get-invitation-email-subject";
import { getInvitationRoleLabel } from "./get-workspace-invitation-email-copy";

describe("workspace invitation email copy", () => {
  it("writes the invitation in Chinese for a Chinese locale", () => {
    expect(getInvitationEmailSubject("zh-CN", "小明", "设计", "WK")).toBe(
      "小明 邀请你加入 WK 上的 设计",
    );
    expect(getInvitationRoleLabel("zh-CN", "member")).toBe("成员");
    expect(getInvitationRoleLabel("zh_CN", "member")).toBe("成员");
  });

  it("matches the whole language subtag", () => {
    expect(getInvitationRoleLabel("zhx-CN", "member")).toBe("Member");
    expect(getInvitationRoleLabel("da-DK", "member")).toBe("Member");
  });
});
