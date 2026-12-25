import { OpenAPIHono } from "@hono/zod-openapi";
import { afterAll, beforeEach, describe, expect, it, vi } from "vite-plus/test";

const m = vi.hoisted(() => ({ getDesktopReminders: vi.fn() }));

vi.mock("../database", () => ({ default: {} }));
vi.mock("./paths", () => ({ isStandaloneDesktopMode: () => true }));
vi.mock("./desktop-reminders", () => ({
  getDesktopReminders: m.getDesktopReminders,
}));

const savedToken = process.env.WK_DESKTOP_TOKEN;
process.env.WK_DESKTOP_TOKEN = "launch-token";
const { registerDesktopShellRoutes } = await import("./desktop-shell-routes");

const api = new OpenAPIHono();
registerDesktopShellRoutes(api as never);

const get = (path: string, token?: string) =>
  api.request(path, {
    headers: token ? { "x-wk-desktop-token": token } : {},
  });

afterAll(() => {
  if (savedToken === undefined) delete process.env.WK_DESKTOP_TOKEN;
  else process.env.WK_DESKTOP_TOKEN = savedToken;
});

beforeEach(() => {
  m.getDesktopReminders.mockReset();
  m.getDesktopReminders.mockResolvedValue({
    items: [
      {
        id: "n1",
        createdAt: "2026-03-01T08:00:01.000Z",
        title: "任务已逾期",
        body: "交房租 已超过截止日期",
      },
    ],
    total: 1,
    cursor: "2026-03-01T08:00:01.000000Z~n1",
  });
});

describe("GET /standalone/desktop/reminders", () => {
  it("requires the launch token", async () => {
    expect((await get("/standalone/desktop/reminders")).status).toBe(403);
    expect((await get("/standalone/desktop/reminders", "wrong")).status).toBe(
      403,
    );
    expect(m.getDesktopReminders).not.toHaveBeenCalled();
  });

  it("passes the parsed cursor and returns the payload", async () => {
    const response = await get(
      "/standalone/desktop/reminders?after=2026-03-01T08:00:00.000000Z~n0",
      "launch-token",
    );
    expect(response.status).toBe(200);
    expect(m.getDesktopReminders).toHaveBeenCalledWith({
      createdAt: "2026-03-01T08:00:00.000000Z",
      id: "n0",
    });
    expect(await response.json()).toEqual({
      items: [
        {
          id: "n1",
          createdAt: "2026-03-01T08:00:01.000Z",
          title: "任务已逾期",
          body: "交房租 已超过截止日期",
        },
      ],
      total: 1,
      cursor: "2026-03-01T08:00:01.000000Z~n1",
    });
  });

  it("asks for the stream end without a cursor", async () => {
    await get("/standalone/desktop/reminders", "launch-token");
    expect(m.getDesktopReminders).toHaveBeenCalledWith(undefined);
  });

  it("rejects a malformed cursor", async () => {
    const response = await get(
      "/standalone/desktop/reminders?after=not-a-time",
      "launch-token",
    );
    expect(response.status).toBe(400);
    expect(m.getDesktopReminders).not.toHaveBeenCalled();
  });
});
