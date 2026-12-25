type LoginIdentity = {
  // Stored as text; anything but a preset counts as a custom server.
  provider: string;
  email: string;
  username?: string | null;
};

/**
 * The IMAP login name. Every preset provider logs in with the full address,
 * so a username typed for a preset (a QQ number, a nickname) is ignored
 * instead of silently breaking the login. Only custom servers may differ.
 */
export function resolveLoginUsername(identity: LoginIdentity): string {
  const email = identity.email.trim();
  if (identity.provider !== "custom") return email;
  return identity.username?.trim() || email;
}

// Authorization codes and Google app passwords never contain whitespace, but
// copying them from a web page often adds spaces or a line break.
const WHITESPACE_FREE_SECRETS: ReadonlySet<string> = new Set([
  "qq",
  "163",
  "gmail",
]);

export function normalizeMailPassword(
  provider: string,
  password: string,
): string {
  return WHITESPACE_FREE_SECRETS.has(provider)
    ? password.replace(/\s+/g, "")
    : password.trim();
}
