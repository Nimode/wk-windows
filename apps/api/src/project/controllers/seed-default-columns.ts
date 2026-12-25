import type db from "../../database";
import { columnTable } from "../../database/schema";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export const DEFAULT_PROJECT_COLUMNS = [
  {
    name: "待处理",
    slug: "to-do",
    position: 0,
    isFinal: false,
    color: "#64748b",
  },
  {
    name: "进行中",
    slug: "in-progress",
    position: 1,
    isFinal: false,
    color: "#2563eb",
  },
  {
    name: "待复核",
    slug: "in-review",
    position: 2,
    isFinal: false,
    color: "#d97706",
  },
  {
    name: "已完成",
    slug: "done",
    position: 3,
    isFinal: true,
    color: "#16a34a",
  },
] as const;

/** Every new project starts with these status columns. */
export async function seedDefaultColumns(tx: Transaction, projectId: string) {
  await tx.insert(columnTable).values(
    DEFAULT_PROJECT_COLUMNS.map((column) => ({
      projectId,
      name: column.name,
      slug: column.slug,
      position: column.position,
      color: column.color,
      isFinal: column.isFinal,
    })),
  );
}
