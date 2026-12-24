import { describe, expect, it } from "vite-plus/test";
import { ApiError } from "../../errors/api-error";
import { describeImapError } from "./describe-imap-error";

function imapError(fields: Record<string, unknown>) {
  return Object.assign(
    new Error(String(fields.message ?? "Command failed")),
    fields,
  );
}

describe("describeImapError", () => {
  it("recognises failed logins", () => {
    expect(
      describeImapError(
        imapError({
          authenticationFailed: true,
          responseText: "Invalid credentials",
        }),
      ),
    ).toEqual({ code: "auth_failed", message: "Invalid credentials" });
  });

  it("recognises NetEase's Unsafe Login rejection", () => {
    expect(
      describeImapError(
        imapError({
          responseText: "Unsafe Login. Please contact kefu@188.com",
        }),
      ).code,
    ).toBe("unsafe_login");
  });

  it("maps network and TLS failures", () => {
    const codeOf = (code: string) =>
      describeImapError(imapError({ code })).code;
    expect(codeOf("CONNECT_TIMEOUT")).toBe("timeout");
    expect(codeOf("ENOTFOUND")).toBe("host_not_found");
    expect(codeOf("ECONNREFUSED")).toBe("connection_failed");
    expect(codeOf("ERR_SSL_WRONG_VERSION_NUMBER")).toBe("tls_error");
    expect(codeOf("SOMETHING_ELSE")).toBe("unknown");
    expect(codeOf("BLOCKED_MAIL_HOST")).toBe("blocked_host");
  });

  it("never echoes the password and keeps messages short", () => {
    const result = describeImapError(
      imapError({ message: `LOGIN user hunter2 failed\r\n${"x".repeat(500)}` }),
      ["hunter2"],
    );
    expect(result.message).not.toContain("hunter2");
    expect(result.message).not.toMatch(/[\r\n]/);
    expect(Array.from(result.message).length).toBeLessThanOrEqual(200);
  });

  it("reports unreadable stored credentials", () => {
    expect(
      describeImapError(
        new ApiError(500, {
          message: "The stored mail password could not be decrypted",
          code: "MAIL_PASSWORD_UNREADABLE",
        }),
      ).code,
    ).toBe("credentials_unreadable");
  });
});
