import type {
  CreateMailAccountRequest,
  MailAccount,
  MailProvider,
  TestMailConnectionRequest,
  UpdateMailAccountRequest,
} from "@/types/mail";
import {
  CUSTOM_DEFAULT_PORTS,
  detectMailProvider,
  MAIL_PROVIDER_PRESETS,
} from "./mail-provider-presets";

export const MAIL_SYNC_INTERVALS = [5, 15, 30, 60] as const;
export type MailSyncInterval = (typeof MAIL_SYNC_INTERVALS)[number];

export type MailAccountFormState = {
  label: string;
  email: string;
  provider: MailProvider;
  host: string;
  port: string;
  secure: boolean;
  username: string;
  password: string;
  enabled: boolean;
  syncIntervalMinutes: MailSyncInterval;
};

export function isMailSyncInterval(value: number): value is MailSyncInterval {
  return (MAIL_SYNC_INTERVALS as readonly number[]).includes(value);
}

export function createMailAccountFormState(
  account?: MailAccount,
): MailAccountFormState {
  if (!account) {
    const preset = MAIL_PROVIDER_PRESETS.qq.server;
    return {
      label: "",
      email: "",
      provider: "qq",
      host: preset?.host ?? "",
      port: String(preset?.port ?? CUSTOM_DEFAULT_PORTS.secure),
      secure: preset?.secure ?? true,
      username: "",
      password: "",
      enabled: true,
      syncIntervalMinutes: 5,
    };
  }

  return {
    label: account.label,
    email: account.email,
    provider: account.provider,
    host: account.host,
    port: String(account.port),
    secure: account.secure,
    // Only custom servers have their own login name; presets always use the
    // address. Shown empty when it is just the address.
    username:
      account.provider === "custom" && account.username !== account.email
        ? account.username
        : "",
    password: "",
    enabled: account.enabled,
    syncIntervalMinutes: isMailSyncInterval(account.syncIntervalMinutes)
      ? account.syncIntervalMinutes
      : 5,
  };
}

/** Prefills the server from the preset; custom keeps what was entered. */
export function applyProvider(
  state: MailAccountFormState,
  provider: MailProvider,
): MailAccountFormState {
  const server = MAIL_PROVIDER_PRESETS[provider].server;
  if (!server) return { ...state, provider };
  return {
    ...state,
    provider,
    username: "",
    host: server.host,
    port: String(server.port),
    secure: server.secure,
  };
}

/** Switching TLS on a custom server moves the port between 993 and 143. */
export function applySecure(
  state: MailAccountFormState,
  secure: boolean,
): MailAccountFormState {
  const defaults = [
    String(CUSTOM_DEFAULT_PORTS.secure),
    String(CUSTOM_DEFAULT_PORTS.plain),
  ];
  const port = defaults.includes(state.port.trim())
    ? String(secure ? CUSTOM_DEFAULT_PORTS.secure : CUSTOM_DEFAULT_PORTS.plain)
    : state.port;
  return { ...state, secure, port };
}

export function applyEmail(
  state: MailAccountFormState,
  email: string,
  detectProvider: boolean,
): MailAccountFormState {
  const next = { ...state, email };
  const detected = detectProvider ? detectMailProvider(email) : null;
  return detected && detected !== state.provider
    ? applyProvider(next, detected)
    : next;
}

function parsePort(value: string): number | null {
  if (!/^\d{1,5}$/.test(value.trim())) return null;
  const port = Number(value);
  return port >= 1 && port <= 65535 ? port : null;
}

function looksLikeEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function canSubmitMailAccount(
  state: MailAccountFormState,
  isEdit: boolean,
): boolean {
  return (
    looksLikeEmail(state.email) &&
    state.host.trim() !== "" &&
    parsePort(state.port) !== null &&
    (isEdit || state.password !== "")
  );
}

function connection(state: MailAccountFormState) {
  const email = state.email.trim();
  const custom = state.provider === "custom";
  return {
    email,
    provider: state.provider,
    host: state.host.trim(),
    port: parsePort(state.port) ?? CUSTOM_DEFAULT_PORTS.secure,
    secure: state.secure,
    // Presets log in with the address; a stray username must not break that.
    username: (custom && state.username.trim()) || email,
  };
}

export function toCreateMailAccountRequest(
  state: MailAccountFormState,
): CreateMailAccountRequest {
  const base = connection(state);
  return {
    ...base,
    label: state.label.trim() || base.email,
    password: state.password,
    enabled: state.enabled,
    syncIntervalMinutes: state.syncIntervalMinutes,
  };
}

export function toUpdateMailAccountRequest(
  state: MailAccountFormState,
): UpdateMailAccountRequest {
  const base = connection(state);
  return {
    ...base,
    label: state.label.trim() || base.email,
    // Omitted means "keep the saved password".
    ...(state.password ? { password: state.password } : {}),
    enabled: state.enabled,
    syncIntervalMinutes: state.syncIntervalMinutes,
  };
}

export function toTestMailConnectionRequest(
  state: MailAccountFormState,
  accountId?: string,
): TestMailConnectionRequest {
  return {
    ...connection(state),
    ...(state.password ? { password: state.password } : { accountId }),
  };
}
