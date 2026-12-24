import { describe, expect, it } from "vite-plus/test";
import { getInvitationEmailSubject } from "../../../apps/api/src/utils/get-invitation-email-subject";

describe("getInvitationEmailSubject", () => {
  it("uses Simplified Chinese copy for Chinese locales", () => {
    expect(getInvitationEmailSubject("zh-CN", "Alice", "产品团队")).toBe(
      "Alice 邀请你加入 Kaneo 上的 产品团队",
    );
    expect(getInvitationEmailSubject("zh", "Alice", "产品团队")).toBe(
      "Alice 邀请你加入 Kaneo 上的 产品团队",
    );
  });

  it("uses the English copy for English locales", () => {
    expect(getInvitationEmailSubject("en-US", "Alice", "Product")).toBe(
      "Alice invited you to join Product on Kaneo",
    );
  });

  it("uses the English fallback for unsupported locales", () => {
    expect(getInvitationEmailSubject("es-ES", "Alice", "Producto")).toBe(
      "Alice invited you to join Producto on Kaneo",
    );
  });
});
