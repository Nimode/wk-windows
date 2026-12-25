import { eq } from "drizzle-orm";
import db from "../../database";
import { mailUserSettingsTable } from "../../database/schema";

export type MailUserSettings = {
  autoLoadRemoteImages: boolean;
  syncReadOnOpen: boolean;
};

export const DEFAULT_MAIL_SETTINGS: MailUserSettings = {
  autoLoadRemoteImages: false,
  syncReadOnOpen: true,
};

/** The user's mail preferences; defaults until they change one. */
export async function getMailSettings(
  userId: string,
): Promise<MailUserSettings> {
  const [row] = await db
    .select({
      autoLoadRemoteImages: mailUserSettingsTable.autoLoadRemoteImages,
      syncReadOnOpen: mailUserSettingsTable.syncReadOnOpen,
    })
    .from(mailUserSettingsTable)
    .where(eq(mailUserSettingsTable.userId, userId))
    .limit(1);
  return row ?? { ...DEFAULT_MAIL_SETTINGS };
}
