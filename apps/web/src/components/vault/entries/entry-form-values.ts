import { getExternalWebUrl } from "@/lib/external-url";
import { isBuiltInCategory } from "./vault-categories";

export const ENTRY_LIMITS = {
  name: 200,
  category: 40,
  username: 320,
  url: 2048,
  tags: 10,
  tag: 40,
} as const;

export const CUSTOM_CATEGORY = "__custom__";

export type EntryFormValues = {
  name: string;
  /** A built-in category, or `CUSTOM_CATEGORY` with `customCategory` set. */
  category: string;
  customCategory: string;
  username: string;
  password: string;
  url: string;
  notes: string;
  tags: string;
  projectId: string | null;
  autoTypeSubmit: boolean;
};

export type EntryFormProblem =
  | "nameRequired"
  | "categoryRequired"
  | "urlInvalid"
  | "tooManyTags"
  | "tagTooLong";

export const emptyEntryForm: EntryFormValues = {
  name: "",
  category: "website",
  customCategory: "",
  username: "",
  password: "",
  url: "",
  notes: "",
  tags: "",
  projectId: null,
  autoTypeSubmit: false,
};

/** Commas (either width) or new lines separate tags; repeats are dropped. */
export function parseTags(text: string): string[] {
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const raw of text.split(/[,，\n]/)) {
    const tag = raw.trim();
    const key = tag.toLocaleLowerCase();
    if (!tag || seen.has(key)) continue;
    seen.add(key);
    tags.push(tag);
  }
  return tags;
}

function resolvedCategory(values: EntryFormValues) {
  return values.category === CUSTOM_CATEGORY
    ? values.customCategory.trim()
    : values.category;
}

export function entryFormProblem(
  values: EntryFormValues,
): EntryFormProblem | null {
  if (!values.name.trim()) return "nameRequired";
  if (!resolvedCategory(values)) return "categoryRequired";
  const url = values.url.trim();
  if (url && !getExternalWebUrl(url)) return "urlInvalid";
  const tags = parseTags(values.tags);
  if (tags.length > ENTRY_LIMITS.tags) return "tooManyTags";
  if (tags.some((tag) => tag.length > ENTRY_LIMITS.tag)) return "tagTooLong";
  return null;
}

/** The plaintext fields the server stores next to the encrypted secret. */
export function entryPlainFields(values: EntryFormValues) {
  const url = values.url.trim();
  return {
    name: values.name.trim(),
    category: resolvedCategory(values),
    username: values.username.trim(),
    url: url ? url : null,
    tags: parseTags(values.tags),
    projectId: values.projectId,
    autoTypeSubmit: values.autoTypeSubmit,
  };
}

/** Form values for an existing entry plus its decrypted secret. */
export function entryFormFromEntry(
  entry: {
    name: string;
    category: string;
    username: string;
    url: string | null;
    tags: string[];
    projectId: string | null;
    autoTypeSubmit: boolean;
  },
  secret: { password: string; notes: string },
): EntryFormValues {
  const builtIn = isBuiltInCategory(entry.category);
  return {
    name: entry.name,
    category: builtIn ? entry.category : CUSTOM_CATEGORY,
    customCategory: builtIn ? "" : entry.category,
    username: entry.username,
    password: secret.password,
    url: entry.url ?? "",
    notes: secret.notes,
    tags: entry.tags.join(", "),
    projectId: entry.projectId,
    autoTypeSubmit: entry.autoTypeSubmit,
  };
}
