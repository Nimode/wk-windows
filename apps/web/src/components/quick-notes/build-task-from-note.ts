/** Longest default task title taken from a note, in characters. */
export const NOTE_TASK_TITLE_MAX_LENGTH = 200;

type NoteMail = {
  subject: string | null;
  /** The sender as shown to the user, e.g. "Name <address>". */
  from: string;
};

type MailLines = {
  from: (from: string) => string;
  subject: (subject: string) => string;
};

/**
 * The task a note turns into: its first line is the title (cut to the title
 * limit) and the rest the description. A title that had to be cut keeps the
 * whole first line in the description. Notes made from mail end with the
 * sender and subject.
 */
export function buildTaskFromNote(
  content: string,
  mail: NoteMail | null,
  lines: MailLines,
) {
  const text = content.trim();
  const breakAt = text.indexOf("\n");
  const firstLine = (breakAt === -1 ? text : text.slice(0, breakAt)).trim();
  const rest = breakAt === -1 ? "" : text.slice(breakAt + 1).trim();
  const characters = Array.from(firstLine);
  const cut = characters.length > NOTE_TASK_TITLE_MAX_LENGTH;
  const title = characters.slice(0, NOTE_TASK_TITLE_MAX_LENGTH).join("").trim();

  const parts = [cut ? firstLine : "", rest].filter(Boolean);
  if (mail) {
    const details = [
      mail.from ? lines.from(mail.from) : "",
      mail.subject ? lines.subject(mail.subject) : "",
    ].filter(Boolean);
    if (details.length) parts.push(details.join("\n"));
  }

  return { title, description: parts.join("\n\n") };
}
