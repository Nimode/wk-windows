import { ImapFlow } from "imapflow";
import { readAppVersion } from "../../app-version";
import { MAIL_IMAP_TIMEOUTS } from "../limits";
import { assertMailHostAllowed } from "./assert-mail-host-allowed";

export type ImapConnectionSettings = {
  host: string;
  port: number;
  secure: boolean;
  username: string;
  password: string;
};

function createImapClient(settings: ImapConnectionSettings): ImapFlow {
  return new ImapFlow({
    host: settings.host,
    port: settings.port,
    secure: settings.secure,
    auth: { user: settings.username, pass: settings.password },
    // NetEase (163) rejects logins that do not send an IMAP ID first.
    clientInfo: {
      name: "WK",
      version: readAppVersion() ?? false,
      vendor: "WK",
    },
    logger: false,
    disableAutoIdle: true,
    ...MAIL_IMAP_TIMEOUTS,
  });
}

/**
 * Connects and logs in, runs `work`, then logs out. The connection is closed
 * on every path so one account's failure never leaks a socket.
 */
export async function withImapClient<T>(
  settings: ImapConnectionSettings,
  work: (client: ImapFlow) => Promise<T>,
): Promise<T> {
  await assertMailHostAllowed(settings.host);
  const client = createImapClient(settings);
  // An unhandled 'error' event would crash the process.
  client.on("error", () => {});

  try {
    await client.connect();
    return await work(client);
  } finally {
    if (client.usable) {
      await client.logout().catch(() => client.close());
    } else {
      client.close();
    }
  }
}
