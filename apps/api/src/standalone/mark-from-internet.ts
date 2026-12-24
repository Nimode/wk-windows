import fs from "node:fs/promises";

/**
 * Tags a downloaded file with the Windows "mark of the web", so SmartScreen
 * and Office Protected View treat it as coming from the internet.
 * Best effort: other platforms and non-NTFS volumes are left as they are.
 */
export async function markFromInternet(filePath: string): Promise<void> {
  if (process.platform !== "win32") return;
  await fs
    .writeFile(`${filePath}:Zone.Identifier`, "[ZoneTransfer]\r\nZoneId=3\r\n")
    .catch(() => {});
}
