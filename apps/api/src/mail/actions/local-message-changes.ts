import { and, eq, inArray } from "drizzle-orm";
import db from "../../database";
import { mailMessageTable } from "../../database/schema";
import type { MailFolderRole } from "../folders";
import type { ActionRow } from "./group-targets";
import type { LocalFlagPatch } from "./message-action";
import type { MovedRowPlan } from "./plan-moved-rows";

export async function patchMessageFlags(
  ids: readonly string[],
  patch: LocalFlagPatch,
): Promise<void> {
  if (ids.length === 0) return;
  await db
    .update(mailMessageTable)
    .set(patch)
    .where(inArray(mailMessageTable.id, [...ids]));
}

/** Puts back each row's own previous flags after the server refused. */
export async function restoreMessageFlags(
  rows: readonly ActionRow[],
  patch: LocalFlagPatch,
): Promise<void> {
  const field = patch.isRead !== undefined ? "isRead" : "isFlagged";
  for (const value of [true, false]) {
    const ids = rows.filter((row) => row[field] === value).map((row) => row.id);
    if (ids.length > 0) await patchMessageFlags(ids, { [field]: value });
  }
}

export async function deleteMessages(ids: readonly string[]): Promise<void> {
  if (ids.length === 0) return;
  await db
    .delete(mailMessageTable)
    .where(inArray(mailMessageTable.id, [...ids]));
}

/**
 * Moves rows to their new mailbox and UID. A row the destination's sync
 * already stored under that UID is a duplicate and is removed instead.
 */
export async function relocateMessages(
  accountId: string,
  folder: MailFolderRole,
  plan: MovedRowPlan,
): Promise<void> {
  await db.transaction(async (tx) => {
    for (const row of plan.relocate) {
      const [existing] = await tx
        .select({ id: mailMessageTable.id })
        .from(mailMessageTable)
        .where(
          and(
            eq(mailMessageTable.accountId, accountId),
            eq(mailMessageTable.folder, folder),
            eq(mailMessageTable.uidValidity, row.uidValidity),
            eq(mailMessageTable.uid, row.uid),
          ),
        )
        .limit(1);
      if (existing) {
        await tx
          .delete(mailMessageTable)
          .where(eq(mailMessageTable.id, row.id));
      } else {
        await tx
          .update(mailMessageTable)
          .set({ folder, uid: row.uid, uidValidity: row.uidValidity })
          .where(eq(mailMessageTable.id, row.id));
      }
    }
    if (plan.drop.length > 0) {
      await tx
        .delete(mailMessageTable)
        .where(inArray(mailMessageTable.id, plan.drop));
    }
  });
}
