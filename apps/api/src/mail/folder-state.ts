import { and, eq, inArray } from "drizzle-orm";
import db from "../database";
import { mailFolderStateTable, mailMessageTable } from "../database/schema";
import type { MailFolderRole } from "./folders";

export type FolderState = typeof mailFolderStateTable.$inferSelect;

export type FolderStatePatch = Partial<
  Pick<
    FolderState,
    "uidValidity" | "lastSeenUid" | "highestModseq" | "flagsSyncedAt"
  >
>;

export async function loadFolderStates(
  accountIds: readonly string[],
): Promise<FolderState[]> {
  if (accountIds.length === 0) return [];
  return db
    .select()
    .from(mailFolderStateTable)
    .where(inArray(mailFolderStateTable.accountId, [...accountIds]));
}

/** Creates or updates the state of one mailbox of an account. */
export async function saveFolderState(
  accountId: string,
  role: MailFolderRole,
  path: string,
  patch: FolderStatePatch,
): Promise<void> {
  await db
    .insert(mailFolderStateTable)
    .values({ accountId, role, path, ...patch })
    .onConflictDoUpdate({
      target: [mailFolderStateTable.accountId, mailFolderStateTable.role],
      set: { path, ...patch },
    });
}

/**
 * Points the account at another Trash folder, or none. Its messages and
 * position belonged to the old folder, so both start over.
 */
export async function replaceTrashFolder(
  accountId: string,
  path: string | null,
): Promise<void> {
  await db.transaction(async (tx) => {
    await tx
      .delete(mailMessageTable)
      .where(
        and(
          eq(mailMessageTable.accountId, accountId),
          eq(mailMessageTable.folder, "trash"),
        ),
      );
    await tx
      .delete(mailFolderStateTable)
      .where(
        and(
          eq(mailFolderStateTable.accountId, accountId),
          eq(mailFolderStateTable.role, "trash"),
        ),
      );
    if (path) {
      await tx
        .insert(mailFolderStateTable)
        .values({ accountId, role: "trash", path });
    }
  });
}

/** Forgets every mailbox position, e.g. after the account's server changed. */
export async function resetFolderStates(accountId: string): Promise<void> {
  await db
    .delete(mailFolderStateTable)
    .where(eq(mailFolderStateTable.accountId, accountId));
}
