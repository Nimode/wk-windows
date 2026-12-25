import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createInstance } from "i18next";
import type { ComponentProps } from "react";
import { I18nextProvider } from "react-i18next";
import { afterEach, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import zh from "@i18n/zh-CN.json";
import { MailBody } from "./mail-body";

afterEach(cleanup);

// jsdom has no ResizeObserver; the frame sizing only needs it to exist.
beforeAll(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

type BodyMessage = ComponentProps<typeof MailBody>["message"];

const empty: BodyMessage = {
  html: null,
  text: null,
  htmlTruncated: false,
  textTruncated: false,
  oversized: false,
};

async function renderBody(message: Partial<BodyMessage>) {
  const i18n = createInstance();
  await i18n.init({ lng: "zh-CN", resources: { "zh-CN": zh } });
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <I18nextProvider i18n={i18n}>
        <MailBody message={{ ...empty, ...message }} />
      </I18nextProvider>
    </QueryClientProvider>,
  );
}

describe("MailBody", () => {
  it("renders HTML in a sandboxed frame without scripts", async () => {
    await renderBody({ html: "<p>你好</p>" });
    const frame = screen.getByTitle(zh.mail.detail.frameTitle);

    // Same origin only, for sizing; never scripts, popups, forms or navigation.
    expect(frame.getAttribute("sandbox")).toBe("allow-same-origin");
    expect(frame.getAttribute("srcdoc")).toContain("<p>你好</p>");
    expect(frame.getAttribute("srcdoc")).toContain("default-src 'none'");
    expect(screen.queryByText(zh.mail.detail.showRemoteImages)).toBeNull();
  });

  it("loads remote images for this message only after asking", async () => {
    await renderBody({ html: '<img src="https://cdn.test/a.png">' });
    const frame = screen.getByTitle(zh.mail.detail.frameTitle);
    expect(frame.getAttribute("srcdoc")).toContain("img-src data:;");

    fireEvent.click(screen.getByText(zh.mail.detail.showRemoteImages));

    expect(
      screen.getByTitle(zh.mail.detail.frameTitle).getAttribute("srcdoc"),
    ).toContain("img-src data: https:");
    expect(screen.queryByText(zh.mail.detail.showRemoteImages)).toBeNull();
  });

  it("loads remote images at once when the message allows them", async () => {
    await renderBody({
      html: '<img src="http://cdn.test/a.png">',
      allowRemoteImages: true,
      fromAddress: "news@shop.test",
    });

    expect(
      screen.getByTitle(zh.mail.detail.frameTitle).getAttribute("srcdoc"),
    ).toContain("img-src data: https: http:");
    expect(screen.queryByText(zh.mail.detail.showRemoteImages)).toBeNull();
  });

  it("offers to trust the sender when images are blocked", async () => {
    await renderBody({
      html: '<img src="https://cdn.test/a.png">',
      fromAddress: "News@Shop.test",
    });

    expect(
      screen.getByText(
        zh.mail.detail.alwaysShowFrom.replace("{{sender}}", "news@shop.test"),
      ),
    ).toBeTruthy();
  });

  it("shows plain-text mail as escaped text", async () => {
    const { container } = await renderBody({
      text: "<script>alert(1)</script> 明天见",
    });

    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("iframe")).toBeNull();
    expect(screen.getByText("<script>alert(1)</script> 明天见")).toBeTruthy();
  });

  it("explains oversized and empty messages", async () => {
    await renderBody({ oversized: true, html: "<p>x</p>" });
    expect(screen.getByText(zh.mail.detail.oversized)).toBeTruthy();
    cleanup();
    await renderBody({});
    expect(screen.getByText(zh.mail.detail.emptyBody)).toBeTruthy();
  });
});
