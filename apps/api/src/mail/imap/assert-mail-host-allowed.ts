import { isStandaloneDesktopMode } from "../../standalone/paths";
import { assertPublicDestination } from "../../utils/assert-public-destination";
import { DestinationLookupError } from "../../utils/destination-lookup-error";

export class BlockedMailHostError extends Error {
  readonly code = "BLOCKED_MAIL_HOST";
}

/**
 * On a shared server, a mail account must not turn the API into a probe of
 * its private network. The desktop app connects wherever its user says.
 * The check resolves the name once; it does not pin the connection to it.
 */
export async function assertMailHostAllowed(host: string): Promise<void> {
  if (isStandaloneDesktopMode()) return;

  const urlHost = host.includes(":") ? `[${host}]` : host;
  try {
    await assertPublicDestination(`https://${urlHost}`, "Mail server");
  } catch (error) {
    // DestinationLookupError carries code ENOTFOUND: "host not found".
    if (error instanceof DestinationLookupError) throw error;
    throw new BlockedMailHostError(
      error instanceof Error ? error.message : "Mail server is not allowed",
    );
  }
}
