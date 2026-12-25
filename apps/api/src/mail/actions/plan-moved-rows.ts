import type { MoveResult } from "../imap/run-folder-operation";

export type MovedRowPlan = {
  /** Rows that now live at a known UID of the destination. */
  relocate: Array<{ id: string; uid: number; uidValidity: number }>;
  /** Rows whose new UID is unknown; the destination's next sync adds them. */
  drop: string[];
};

/**
 * A moved message gets a new UID in its new mailbox. With a COPYUID map
 * (UIDPLUS) the local row follows it in place; otherwise it is removed and
 * comes back from the destination's sync. A known destination UIDVALIDITY
 * that differs from the reported one means the map cannot be trusted.
 */
export function planMovedRows(
  rows: ReadonlyArray<{ id: string; uid: number }>,
  moved: MoveResult | null,
  knownDestinationUidValidity: number | null,
): MovedRowPlan {
  const uidValidity = moved?.uidValidity ?? null;
  const usable =
    moved?.uidMap &&
    uidValidity !== null &&
    (knownDestinationUidValidity === null ||
      knownDestinationUidValidity === uidValidity);

  const plan: MovedRowPlan = { relocate: [], drop: [] };
  for (const row of rows) {
    const uid = usable ? moved.uidMap?.get(row.uid) : undefined;
    if (uid !== undefined && uidValidity !== null) {
      plan.relocate.push({ id: row.id, uid, uidValidity });
    } else {
      plan.drop.push(row.id);
    }
  }
  return plan;
}
