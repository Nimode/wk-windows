import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { CLIPBOARD_CLEAR_MS, copySecret } from "./copy-to-clipboard";

function fakeClipboard(readable = true) {
  let text = "";
  return {
    get text() {
      return text;
    },
    set text(value: string) {
      text = value;
    },
    writeText: vi.fn(async (value: string) => {
      text = value;
    }),
    readText: vi.fn(async () => {
      if (!readable) throw new DOMException("denied", "NotAllowedError");
      return text;
    }),
  };
}

function focus(hasFocus: boolean) {
  vi.spyOn(document, "hasFocus").mockReturnValue(hasFocus);
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

async function elapse() {
  await vi.advanceTimersByTimeAsync(CLIPBOARD_CLEAR_MS);
}

describe("copySecret", () => {
  it("clears the password after 30 seconds", async () => {
    const clipboard = fakeClipboard();
    await copySecret("s3cret", { clipboard });
    expect(clipboard.text).toBe("s3cret");
    await vi.advanceTimersByTimeAsync(CLIPBOARD_CLEAR_MS - 1);
    expect(clipboard.text).toBe("s3cret");
    await vi.advanceTimersByTimeAsync(1);
    expect(clipboard.text).toBe("");
  });

  it("leaves something else the user copied in the meantime", async () => {
    const clipboard = fakeClipboard();
    await copySecret("s3cret", { clipboard });
    clipboard.text = "copied elsewhere";
    await elapse();
    expect(clipboard.text).toBe("copied elsewhere");
  });

  it("without read access clears only while WK has focus", async () => {
    const unfocused = fakeClipboard(false);
    focus(false);
    await copySecret("s3cret", { clipboard: unfocused });
    await elapse();
    expect(unfocused.text).toBe("s3cret");

    const focused = fakeClipboard(false);
    focus(true);
    await copySecret("s3cret", { clipboard: focused });
    await elapse();
    expect(focused.text).toBe("");
  });

  it("a newer copy replaces the pending clear", async () => {
    const clipboard = fakeClipboard(false);
    focus(true);
    await copySecret("first", { clipboard });
    await vi.advanceTimersByTimeAsync(20_000);
    await copySecret("second", { clipboard });
    await vi.advanceTimersByTimeAsync(20_000);
    expect(clipboard.text).toBe("second");
    await vi.advanceTimersByTimeAsync(10_000);
    expect(clipboard.text).toBe("");
  });
});
