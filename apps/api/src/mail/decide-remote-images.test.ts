import { describe, expect, it } from "vite-plus/test";
import { decideRemoteImages } from "./decide-remote-images";

const none = new Set<string>();

describe("decideRemoteImages", () => {
  it("blocks remote images by default", () => {
    expect(
      decideRemoteImages({
        autoLoadRemoteImages: false,
        trustedAddresses: none,
        fromAddress: "news@shop.example",
      }),
    ).toBe(false);
    expect(
      decideRemoteImages({
        autoLoadRemoteImages: false,
        trustedAddresses: none,
        fromAddress: null,
      }),
    ).toBe(false);
  });

  it("loads them for every mail when the user chose so", () => {
    expect(
      decideRemoteImages({
        autoLoadRemoteImages: true,
        trustedAddresses: none,
        fromAddress: null,
      }),
    ).toBe(true);
  });

  it("loads them for trusted senders, ignoring case", () => {
    const trusted = new Set(["news@shop.example"]);
    expect(
      decideRemoteImages({
        autoLoadRemoteImages: false,
        trustedAddresses: trusted,
        fromAddress: " News@Shop.Example ",
      }),
    ).toBe(true);
    expect(
      decideRemoteImages({
        autoLoadRemoteImages: false,
        trustedAddresses: trusted,
        fromAddress: "other@shop.example",
      }),
    ).toBe(false);
  });
});
