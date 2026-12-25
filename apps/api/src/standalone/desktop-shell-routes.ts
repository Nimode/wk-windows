import { createHash, timingSafeEqual } from "node:crypto";
import type { OpenAPIHono } from "@hono/zod-openapi";
import { eq } from "drizzle-orm";
import { Hono } from "hono";
import type { ApiEnvironment } from "../api-environment";
import db from "../database";
import { mailAccountTable } from "../database/schema";
import { MAIL_SYNC_CONCURRENCY } from "../mail/limits";
import { runWithConcurrency } from "../mail/sync/run-with-concurrency";
import { syncMailAccount } from "../mail/sync/sync-account";
import { getDesktopMailUnread } from "./desktop-mail-unread";
import { getDesktopReminders } from "./desktop-reminders";
import { isStandaloneDesktopMode } from "./paths";
import { parseReminderCursor } from "./reminder-cursor";

const TOKEN_HEADER = "x-wk-desktop-token";

function digest(value: string) {
  return createHash("sha256").update(value).digest();
}

/** Constant-time check; hashing first makes both sides the same length. */
export function isDesktopTokenValid(
  expected: string,
  given: string | undefined,
): boolean {
  if (!expected || !given) return false;
  return timingSafeEqual(digest(expected), digest(given));
}

async function syncAllEnabledAccounts() {
  const rows = await db
    .select({ id: mailAccountTable.id })
    .from(mailAccountTable)
    .where(eq(mailAccountTable.enabled, true));
  await runWithConcurrency(
    rows.map((row) => row.id),
    MAIL_SYNC_CONCURRENCY,
    (id) => syncMailAccount(id),
  );
}

/**
 * Internal routes for the WK desktop shell (tray tooltip and menu). They are
 * not part of the public API: they only exist when the shell started this
 * sidecar with a per-launch token, and every request must carry that token.
 * The desktop app has a single local user, so counts cover all local INBOX
 * mail, in total and per enabled account; the trash is not counted. Task
 * reminders likewise cover every local user.
 */
export function registerDesktopShellRoutes(api: OpenAPIHono<ApiEnvironment>) {
  const token = process.env.WK_DESKTOP_TOKEN?.trim() ?? "";
  if (!token || !isStandaloneDesktopMode()) return;

  const shell = new Hono<ApiEnvironment>();

  shell.use("*", async (c, next) => {
    if (!isDesktopTokenValid(token, c.req.header(TOKEN_HEADER))) {
      return c.json({ message: "Forbidden" }, 403);
    }
    await next();
  });

  shell.get("/mail-unread", async (c) => c.json(await getDesktopMailUnread()));

  // Task reminders for Windows notifications; see getDesktopReminders.
  shell.get("/reminders", async (c) => {
    const cursor = parseReminderCursor(c.req.query("after"));
    if (cursor === null) return c.json({ message: "Invalid cursor" }, 400);
    return c.json(await getDesktopReminders(cursor));
  });

  // Returns at once: the tray polls the unread count for the outcome.
  shell.post("/mail-sync", (c) => {
    void syncAllEnabledAccounts().catch((error: unknown) => {
      console.error("mail: tray sync failed", error);
    });
    return c.json({ started: true }, 202);
  });

  api.route("/standalone/desktop", shell);
}
