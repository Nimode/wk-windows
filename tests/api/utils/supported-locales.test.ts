import { describe, expect, it } from "vite-plus/test";
import {
  resolveSupportedLocale,
  SUPPORTED_LOCALES,
} from "../../../apps/api/src/utils/supported-locales";
import { supportedLocales } from "../../../i18n/resources";

describe("SUPPORTED_LOCALES", () => {
  it("matches the locales the web app ships, in the same order", () => {
    expect(SUPPORTED_LOCALES).toEqual(supportedLocales);
  });
});

describe("resolveSupportedLocale", () => {
  it.each([
    ["en-US", "en-US"],
    ["EN-us", "en-US"],
    ["en", "en-US"],
    ["en-GB", "en-US"],
    [" en_GB ", "en-US"],
    ["zh-CN", "zh-CN"],
    ["zh", "zh-CN"],
    ["zh_CN", "zh-CN"],
    ["zh-Hans", "zh-CN"],
    ["zh-SG", "zh-CN"],
    // Only Simplified Chinese ships, so Traditional Chinese falls back to it.
    ["zh-TW", "zh-CN"],
    ["zh-Hant", "zh-CN"],
  ])("resolves %p to %p", (value, expected) => {
    expect(resolveSupportedLocale(value)).toBe(expected);
  });

  it.each(["de-DE", "fr", "sv-SE", "", "  ", 42, null, undefined, ["en"]])(
    "has no supported locale for %p",
    (value) => {
      expect(resolveSupportedLocale(value)).toBeNull();
    },
  );
});
