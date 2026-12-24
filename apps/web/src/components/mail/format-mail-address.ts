type MailAddressLike = { name: string | null; address: string | null };

/** "Name <address>", or whichever of the two is known. */
export function formatMailAddress({ name, address }: MailAddressLike): string {
  if (name && address && name !== address) return `${name} <${address}>`;
  return name || address || "";
}

export function formatMailAddressList(list: readonly MailAddressLike[]) {
  return list.map(formatMailAddress).filter(Boolean).join(", ");
}

/** The short sender label for list rows. */
export function mailSenderLabel(
  fromName: string | null,
  fromAddress: string | null,
): string | null {
  return fromName || fromAddress || null;
}
