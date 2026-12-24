import enUS from "../../../../i18n/en-US.json";
import zhCN from "../../../../i18n/zh-CN.json";
import {
  resolveSupportedLocale,
  type SupportedLocale,
} from "../utils/supported-locales";

type Bundle = {
  common: { people: { someone: string } };
  notifications: {
    events: Record<string, Record<string, string>>;
    reminderLeadTime: Record<string, string>;
  };
  tasks: { status: Record<string, string> };
};

const bundles: Record<SupportedLocale, Bundle> = {
  "en-US": enUS,
  "zh-CN": zhCN,
};

type Vars = Record<string, unknown>;

const PLACEHOLDER = /\{\{\s*(\w+)\s*\}\}/g;

function interpolate(template: string, vars: Vars) {
  return template.replace(PLACEHOLDER, (_, key: string) =>
    String(vars[key] ?? ""),
  );
}

function plural(
  forms: Record<string, string>,
  prefix: string,
  count: number,
  locale: SupportedLocale,
) {
  const category = new Intl.PluralRules(locale).select(count);
  const template =
    forms[`${prefix}_${category}`] ?? forms[`${prefix}_other`] ?? "";
  return interpolate(template, { count });
}

function toDisplayCase(value: string) {
  return value
    .replace(/[-_]/g, " ")
    .split(" ")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

function statusLabel(bundle: Bundle, status: unknown) {
  const value = String(status ?? "");
  return Object.hasOwn(bundle.tasks.status, value)
    ? bundle.tasks.status[value]
    : toDisplayCase(value);
}

export function formatReminderLeadTime(
  minutes: number | null,
  locale: SupportedLocale = "en-US",
) {
  if (minutes === null || !Number.isSafeInteger(minutes) || minutes < 0)
    return "";
  const forms = bundles[locale].notifications.reminderLeadTime;
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const parts: string[] = [];
  if (days) parts.push(plural(forms, "days", days, locale));
  if (hours) parts.push(plural(forms, "hours", hours, locale));
  if (minutes % 60 || !parts.length)
    parts.push(plural(forms, "minutes", minutes % 60, locale));
  return new Intl.ListFormat(locale, { type: "unit" }).format(parts);
}

// Uses the same i18n keys as apps/web/src/components/notification/notification-text.ts
// so email, ntfy and webhook deliveries read like the in-app list.
export function getLocalizedDeliveryContent(
  type: string,
  eventData: Vars,
  locale: string | null | undefined,
): { title: string; body: string } | null {
  const resolved = resolveSupportedLocale(locale) ?? "en-US";
  const bundle = bundles[resolved];
  // Ignore inherited keys such as "constructor" when looking up copy.
  const copy = Object.hasOwn(bundle.notifications.events, type)
    ? bundle.notifications.events[type]
    : undefined;
  if (!copy) return null;

  let vars: Vars = eventData;
  let content = copy.content;
  if (type === "task_mention") {
    const name = eventData.mentionerName;
    vars = {
      ...eventData,
      mentionerName:
        typeof name === "string" && name.trim()
          ? name
          : bundle.common.people.someone,
    };
  } else if (type === "task_status_changed") {
    vars = {
      ...eventData,
      oldStatus: statusLabel(bundle, eventData.oldStatus),
      newStatus: statusLabel(bundle, eventData.newStatus),
    };
  } else if (type === "due_date_reminder") {
    const minutes = Number(eventData.leadTimeMinutes ?? 1440);
    if (minutes === 0) {
      content = copy.contentSoon;
    } else {
      vars = {
        ...eventData,
        leadTime: formatReminderLeadTime(minutes, resolved),
      };
    }
  } else if (type === "time_entry_created") {
    content = eventData.taskTitle
      ? copy.contentWithTask
      : copy.contentWithoutTask;
  }

  const title = copy.title ?? "";
  const body = content ?? "";
  // Keep the existing fallback for payloads still missing required values.
  const missing = [...`${title}${body}`.matchAll(PLACEHOLDER)].some(
    ([, key]) => vars[key as string] == null || vars[key as string] === "",
  );
  if (missing) return null;

  return { title: interpolate(title, vars), body: interpolate(body, vars) };
}
