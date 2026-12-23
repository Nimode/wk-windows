import { isSmtpConfigured } from "@kaneo/email";
import { config } from "dotenv-mono";
import { isBillingEnabled } from "../billing/config";
import {
  DEFAULT_STORED_SETTINGS,
  type InstanceSettings,
  resolveInstanceSettings,
} from "../instance-settings/resolve-instance-settings";
import { isStandaloneDesktopMode } from "../standalone/paths";
import { isStorageConfigured } from "../storage/s3";
import {
  parseCustomOAuthAccountUrl,
  parseManagedProfileFields,
} from "./custom-oauth-env";
import { resolveFileSecret } from "./file-secret";
import { isGithubSsoConfigured } from "./github-sso-env";
import { isCloud } from "./is-cloud";

config();

function isBillingAvailable() {
  if (isStandaloneDesktopMode()) return false;
  try {
    return isBillingEnabled();
  } catch {
    return false;
  }
}

function getSettings(
  instance: InstanceSettings = resolveInstanceSettings(
    DEFAULT_STORED_SETTINGS,
    process.env,
  ),
) {
  const standalone = isStandaloneDesktopMode();

  return {
    isCloud: standalone ? false : isCloud(),
    instanceName: instance.instanceName || "WK",
    disableRegistration: standalone ? true : !instance.registrationEnabled,
    disablePasswordRegistration: standalone
      ? true
      : !instance.passwordRegistrationEnabled,
    disableEmailOtpSignIn:
      standalone || process.env.DISABLE_EMAIL_OTP_SIGN_IN === "true",
    disableWorkspaceCreation: instance.workspaceCreationRestricted,
    disabledIntegrations: instance.disabledIntegrations,
    isDemoMode: false,
    hasSmtp: standalone ? false : isSmtpConfigured(),
    hasImageUploads: isStorageConfigured(),
    hasGithubSignIn: standalone ? false : isGithubSsoConfigured(),
    hasGoogleSignIn: standalone
      ? false
      : Boolean(process.env.GOOGLE_CLIENT_ID) &&
        Boolean(process.env.GOOGLE_CLIENT_SECRET),
    hasDiscordSignIn: standalone
      ? false
      : Boolean(process.env.DISCORD_CLIENT_ID) &&
        Boolean(process.env.DISCORD_CLIENT_SECRET),
    hasCustomOAuth: standalone
      ? false
      : Boolean(process.env.CUSTOM_OAUTH_CLIENT_ID) &&
        Boolean(resolveFileSecret("CUSTOM_OAUTH_CLIENT_SECRET")),
    hasGuestAccess: standalone
      ? false
      : process.env.DISABLE_GUEST_ACCESS !== "true" &&
        process.env.DISABLE_LOGIN_FORM !== "true" &&
        instance.registrationEnabled &&
        instance.passwordRegistrationEnabled,
    disableLoginForm: false,
    customOAuthName: standalone
      ? null
      : process.env.CUSTOM_OAUTH_NAME?.trim() || null,
    customOAuthAutoLogin: false,
    customOAuthLogoutUrl: standalone
      ? null
      : process.env.CUSTOM_OAUTH_LOGOUT_URL || null,
    customOAuthManagedProfileFields: standalone
      ? []
      : parseManagedProfileFields(),
    customOAuthAccountUrl: standalone ? null : parseCustomOAuthAccountUrl(),
    billingEnabled: isBillingAvailable(),
  };
}

export default getSettings;
