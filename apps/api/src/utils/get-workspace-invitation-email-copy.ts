import enUS from "../../../../i18n/en-US.json";
import zhCN from "../../../../i18n/zh-CN.json";

const bundles = {
  en: enUS,
  zhCN: zhCN,
} as const;

function getBundle(locale?: string | null) {
  const language = locale?.toLowerCase().replaceAll("_", "-").split("-")[0];
  if (language === "zh") return bundles.zhCN;

  return bundles.en;
}

export function getWorkspaceInvitationEmailCopy(locale?: string | null) {
  return getBundle(locale).invitations.email;
}

export function getInvitationRoleLabel(locale: string | null, role: string) {
  const labels: Record<string, string> = getBundle(locale).team.roles;

  return role
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean)
    .map((name) => (Object.hasOwn(labels, name) ? labels[name] : name))
    .join(", ");
}
