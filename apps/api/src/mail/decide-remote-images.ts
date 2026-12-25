import { normalizeSenderAddress } from "./normalize-sender-address";

/**
 * Remote images stay blocked unless the user loads them for every mail or
 * trusts this message's sender. Senders match by address, ignoring case.
 */
export function decideRemoteImages(input: {
  autoLoadRemoteImages: boolean;
  trustedAddresses: ReadonlySet<string>;
  fromAddress: string | null;
}): boolean {
  if (input.autoLoadRemoteImages) return true;
  const sender = normalizeSenderAddress(input.fromAddress);
  return sender !== null && input.trustedAddresses.has(sender);
}
