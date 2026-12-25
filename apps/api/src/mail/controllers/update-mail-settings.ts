import db from "../../database";
import { mailUserSettingsTable } from "../../database/schema";
import type { z } from "../../openapi";
import type { updateMailSettingsBody } from "../schema";
import { DEFAULT_MAIL_SETTINGS, getMailSettings } from "./get-mail-settings";

export async function updateMailSettings(
  userId: string,
  body: z.infer<typeof updateMailSettingsBody>,
) {
  const patch = {
    autoLoadRemoteImages: body.autoLoadRemoteImages,
    syncReadOnOpen: body.syncReadOnOpen,
  };
  if (Object.values(patch).every((value) => value === undefined)) {
    return getMailSettings(userId);
  }

  const [row] = await db
    .insert(mailUserSettingsTable)
    .values({ userId, ...DEFAULT_MAIL_SETTINGS, ...definedOnly(patch) })
    .onConflictDoUpdate({
      target: mailUserSettingsTable.userId,
      set: definedOnly(patch),
    })
    .returning({
      autoLoadRemoteImages: mailUserSettingsTable.autoLoadRemoteImages,
      syncReadOnOpen: mailUserSettingsTable.syncReadOnOpen,
    });
  return row ?? getMailSettings(userId);
}

function definedOnly<T extends Record<string, unknown>>(value: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(value).filter(([, entry]) => entry !== undefined),
  ) as Partial<T>;
}
