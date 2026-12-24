import type { AddressObject, EmailAddress } from "mailparser";
import type { MailAddress } from "../../database/schema";

const MAX_ADDRESSES = 100;

function flatten(entries: EmailAddress[]): EmailAddress[] {
  return entries.flatMap((entry) =>
    entry.group ? flatten(entry.group) : [entry],
  );
}

/** Flattens parsed address headers (groups included) into name/address pairs. */
export function toMailAddresses(
  header: AddressObject | AddressObject[] | undefined,
): MailAddress[] {
  if (!header) return [];
  const objects = Array.isArray(header) ? header : [header];

  return flatten(objects.flatMap((object) => object.value))
    .map((entry) => ({
      name: entry.name?.trim() || null,
      address: entry.address?.trim() || null,
    }))
    .filter((entry) => entry.name || entry.address)
    .slice(0, MAX_ADDRESSES);
}
