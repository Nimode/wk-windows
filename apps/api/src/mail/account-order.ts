import { asc } from "drizzle-orm";
import { mailAccountTable } from "../database/schema";

/** The user's account order; ties (e.g. before any reorder) keep creation order. */
export const mailAccountOrder = [
  asc(mailAccountTable.sortOrder),
  asc(mailAccountTable.createdAt),
  asc(mailAccountTable.id),
];
