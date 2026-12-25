import { type KeyboardEvent, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Textarea } from "@/components/ui/textarea";
import useCreateQuickNote from "@/hooks/mutations/quick-note/use-create-quick-note";
import { isComposing } from "@/lib/is-composing";
import { captureKeyAction } from "./capture-key-action";
import { QUICK_NOTE_MAX_LENGTH } from "./quick-note-limits";

/** The box at the top of the page; focused on open so typing starts at once. */
export function QuickNoteCapture() {
  const { t } = useTranslation();
  const hintId = useId();
  const [text, setText] = useState("");
  const { mutate: create } = useCreateQuickNote();

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    const action = captureKeyAction({
      key: event.key,
      shiftKey: event.shiftKey,
      composing: isComposing(event.nativeEvent),
    });
    if (action === "clear") {
      event.preventDefault();
      setText("");
    } else if (action === "save") {
      event.preventDefault();
      const content = text.trim();
      if (!content) return;
      // The note shows in the list at once; a failed save puts it back here.
      create(
        { content },
        { onError: () => setText((current) => current || content) },
      );
      setText("");
    }
  };

  return (
    <div className="flex flex-col gap-1.5">
      <Textarea
        autoFocus
        aria-label={t("quickNotes:capture.label")}
        aria-describedby={hintId}
        placeholder={t("quickNotes:capture.placeholder")}
        maxLength={QUICK_NOTE_MAX_LENGTH}
        rows={2}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={handleKeyDown}
      />
      <p id={hintId} className="text-muted-foreground text-xs">
        {t("quickNotes:capture.hint")}
      </p>
    </div>
  );
}
