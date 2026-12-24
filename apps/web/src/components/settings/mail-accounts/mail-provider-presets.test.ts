import { describe, expect, it } from "vite-plus/test";
import {
  detectMailProvider,
  MAIL_PROVIDER_ORDER,
  MAIL_PROVIDER_PRESETS,
} from "./mail-provider-presets";

describe("mail provider presets", () => {
  it("prefills the IMAP servers of the supported providers over TLS", () => {
    expect(MAIL_PROVIDER_PRESETS.qq.server).toEqual({
      host: "imap.qq.com",
      port: 993,
      secure: true,
    });
    expect(MAIL_PROVIDER_PRESETS["163"].server?.host).toBe("imap.163.com");
    expect(MAIL_PROVIDER_PRESETS.gmail.server?.host).toBe("imap.gmail.com");
    expect(MAIL_PROVIDER_PRESETS.icloud.server?.host).toBe("imap.mail.me.com");
    expect(MAIL_PROVIDER_PRESETS.custom.server).toBeNull();
  });

  it("asks for the right kind of secret", () => {
    expect(MAIL_PROVIDER_PRESETS.qq.secret).toBe("authCode");
    expect(MAIL_PROVIDER_PRESETS["163"].secret).toBe("authCode");
    expect(MAIL_PROVIDER_PRESETS.gmail.secret).toBe("appPassword");
    expect(MAIL_PROVIDER_PRESETS.icloud.secret).toBe("appPassword");
  });

  it("lists custom last and offers no enterprise or Outlook presets", () => {
    expect(MAIL_PROVIDER_ORDER).toEqual([
      "qq",
      "163",
      "gmail",
      "icloud",
      "custom",
    ]);
  });

  it("detects the provider from the email domain", () => {
    expect(detectMailProvider("me@QQ.com")).toBe("qq");
    expect(detectMailProvider("me@foxmail.com")).toBe("qq");
    expect(detectMailProvider("me@163.com")).toBe("163");
    expect(detectMailProvider("me@gmail.com")).toBe("gmail");
    expect(detectMailProvider("me@icloud.com")).toBe("icloud");
    expect(detectMailProvider("me@company.cn")).toBeNull();
    expect(detectMailProvider("not-an-email")).toBeNull();
  });
});
