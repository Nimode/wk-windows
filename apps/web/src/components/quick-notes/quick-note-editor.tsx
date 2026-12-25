import { type KeyboardEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { isComposing } from "@/lib/is-composing";
import { captureKeyAction } from "./capture-key-action";
import { QUICK_NOTE_MAX_LENGTH } from "./quick-note-limits";

type QuickNoteEditorProps = {
  initialContent: string;
  onSave: (content: string) => void;
  onCancel: () => void;
};

/** Edits a note in place: Enter saves, Shift+Enter adds a line, Esc cancels. */
export function QuickNoteEditor({
  initialContent,
  onSave,
  onCancel,
}: QuickNoteEditorProps) {
  const { t } = useTranslation();
  const [text, setText] = useState(initialContent);
  const content = text.trim();

  const save = () => {
    if (!content) return;
    if (content === initialContent) onCancel();
    else onSave(content);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    const action = captureKeyAction({
      key: event.key,
      shiftKey: event.shiftKey,
      composing: isComposing(event.nativeEvent),
    });
    if (action === "save") {
      event.preventDefault();
      save();
    } else if (action === "clear") {
      event.preventDefault();
      onCancel();
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <Textarea
        autoFocus
        aria-label={t("quickNotes:item.editLabel")}
        maxLength={QUICK_NOTE_MAX_LENGTH}
        rows={3}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={handleKeyDown}
      />
      <div className="flex justify-end gap-1.5">
        <Button type="button" variant="ghost" size="xs" onClick={onCancel}>
          {t("common:actions.cancel")}
        </Button>
        <Button type="button" size="xs" disabled={!content} onClick={save}>
          {t("quickNotes:item.save")}
        </Button>
      </div>
    </div>
  );
}
